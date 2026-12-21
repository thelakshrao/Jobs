import pg from "pg";
import path from "node:path";
import { BlobServiceClient } from "@azure/storage-blob";

const COMMIT = process.argv.includes("--commit");

const blobService = BlobServiceClient.fromConnectionString(process.env.AZURE_STORAGE_CONNECTION_STRING);
const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});
await client.connect();

// table, key column, file column, container, folder
const TARGETS = [
    ["applicants", "account_id", "photo_url", "images", "profile-photos"],
    ["applicants", "account_id", "resume_url", "resumes", "applicant-resumes"],
    ["companies", "id", "logo_url", "images", "company-logos"],
    ["job_applications", "id", "resume_url", "resumes", "application-resumes"],
];

const EXT = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "application/pdf": ".pdf" };

const work = [];
for (const [table, key, col, container, folder] of TARGETS) {
    const r = await client.query(`select ${key} as id, ${col} as url from ${table} where ${col} like '%res.cloudinary.com%'`);
    for (const row of r.rows) work.push({ table, key, col, container, folder, id: row.id, url: row.url });
}

console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
const counts = {};
work.forEach((w) => { const k = `${w.table}.${w.col}`; counts[k] = (counts[k] || 0) + 1; });
console.log("Files to move:", counts, "total:", work.length);

if (!COMMIT) {
    const bad = [];
    for (const w of work) {
        try {
            const res = await fetch(w.url, { method: "HEAD" });
            if (!res.ok) bad.push(`${w.table}.${w.col} ${w.id} -> HTTP ${res.status}`);
        } catch (e) { bad.push(`${w.table}.${w.col} ${w.id} -> ${e.message}`); }
    }
    console.log("Links that cannot be downloaded:", bad);
    console.log("\nDry run finished. If the numbers look right, run again with --commit.");
    await client.end();
    process.exit(0);
}

for (const [name, access] of [["images", "blob"], ["resumes", undefined]]) {
    try {
        await blobService.getContainerClient(name).createIfNotExists(access ? { access } : {});
    } catch (e) {
        console.error(`Could not create container "${name}":`, e.message);
        console.error('If it mentions public access, enable "Allow enabling anonymous access on individual containers" on the storage account.');
        process.exit(1);
    }
}

let ok = 0;
const failed = [];
for (const w of work) {
    try {
        const res = await fetch(w.url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const type = (res.headers.get("content-type") || "application/octet-stream").split(";")[0];
        const buf = Buffer.from(await res.arrayBuffer());
        const ext = path.extname(new URL(w.url).pathname) || EXT[type] || "";
        const name = `${w.folder}/${w.id}${ext}`;
        const blob = blobService.getContainerClient(w.container).getBlockBlobClient(name);
        await blob.uploadData(buf, { blobHTTPHeaders: { blobContentType: type } });
        await client.query(`update ${w.table} set ${w.col} = $1 where ${w.key} = $2`, [blob.url, w.id]);
        ok++;
    } catch (e) {
        failed.push(`${w.table}.${w.col} ${w.id}: ${e.message}`);
    }
}
console.log({ moved: ok, failed: failed.length });
console.log("Failed:", failed);
await client.end();
process.exit(0);