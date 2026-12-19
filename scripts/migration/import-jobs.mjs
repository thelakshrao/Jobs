import pg from "pg";
import fs from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const COMMIT = process.argv.includes("--commit");

const key = JSON.parse(
    fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./service-account.json", "utf8")
);
initializeApp({ credential: cert(key) });
const db = getFirestore();

const clean = (v) => (typeof v === "string" ? v.trim() || null : v ?? null);
const toDate = (v) => {
    if (!v) return null;
    const d = v.toDate ? v.toDate() : new Date(v);
    return isNaN(d) ? null : d;
};
const toNum = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(String(v).replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : null;
};
const slugify = (s) =>
    (s || "job").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "job";

const today = new Date();
const rows = [];
const report = { noCompany: [], noPoster: [], nameMismatch: [] };

function build(kind, id, d) {
    const isProject = kind === "project";
    const oldId = isProject ? `project_${id}` : id;
    const companyOld = clean(d.companyId);
    const rawPoster = clean(d.postedBy) ?? clean(d.employerUid);
    const posterUid = d.postedByAdmin === true
        ? clean(d.postedByAdminUid)
        : rawPoster === "platform" ? clean(d.postedByAdminUid) : rawPoster;
    const deadline = toDate(d.deadline ?? d.applicationDeadline);

    let status;
    if (isProject) status = deadline && deadline < today ? "closed" : "open";
    else status = String(d.status || "").toLowerCase() === "closed" ? "closed" : "open";

    const country = clean(isProject ? d.country : d.targetCountry ?? d.country);
    const city = clean(isProject ? d.location : d.city);
    const skills = Array.isArray(d.skills) ? d.skills : [];

    rows.push({
        kind, oldId, companyOld, posterUid,
        title: clean(d.title),
        description: clean(d.description),
        country, city,
        job_type: kind === "project" ? "project" : "job",
        pay_min: toNum(isProject ? d.rateAmount : d.salaryMin),
        pay_max: toNum(isProject ? d.rateAmount : d.salaryMax),
        pay_unit: clean(isProject ? d.rateType : d.salaryUnit),
        currency: Array.isArray(d.currencies) ? clean(d.currencies[0]) : null,
        skills, status,
        slug: `${slugify(d.title)}-${id.slice(0, 6).toLowerCase()}`,
        old_data: JSON.stringify(d),
        created_at: toDate(d.createdAt) ?? new Date(),
        updated_at: toDate(d.updatedAt) ?? toDate(d.createdAt) ?? new Date(),
    });
}

(await db.collection("jobs").get()).forEach((x) => build("job", x.id, x.data()));
(await db.collection("projects").get()).forEach((x) => build("project", x.id, x.data()));

console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
console.log({
    total: rows.length,
    jobs: rows.filter((r) => r.job_type === "job").length,
    projects: rows.filter((r) => r.job_type === "project").length,
    open: rows.filter((r) => r.status === "open").length,
    closed: rows.filter((r) => r.status === "closed").length,
});
console.table(
    rows.map((r) => ({
        type: r.job_type, title: r.title, city: r.city, country: r.country,
        pay: `${r.pay_min ?? ""}-${r.pay_max ?? ""} ${r.currency ?? ""} ${r.pay_unit ?? ""}`,
        status: r.status,
    }))
);

if (!COMMIT) {
    console.log("\nDry run finished. If the numbers look right, run again with --commit.");
    process.exit(0);
}

const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});
await client.connect();
try {
    await client.query("begin");
    await client.query(`
    create table if not exists jobs (
      id uuid primary key default gen_random_uuid(),
      company_id uuid references companies(id) on delete set null,
      posted_by_account_id uuid references accounts(id) on delete set null,
      title text,
      description text,
      category_id uuid,
      role_id uuid,
      country text,
      city text,
      job_type text not null default 'job' check (job_type in ('job','project')),
      pay_min numeric,
      pay_max numeric,
      pay_unit text,
      currency text,
      skills text[] not null default '{}',
      status text not null default 'open' check (status in ('open','closed')),
      slug text unique,
      needs_tagging boolean not null default true,
      old_firebase_id text unique,
      old_data jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
  `);

    for (const r of rows) {
        const comp = r.companyOld
            ? await client.query("select id from companies where old_firebase_id = $1", [r.companyOld])
            : { rows: [] };
        const acc = r.posterUid
            ? await client.query("select id from accounts where firebase_uid = $1", [r.posterUid])
            : { rows: [] };
        if (!comp.rows[0]) report.noCompany.push(`${r.oldId} ${r.title}`);
        if (!acc.rows[0]) report.noPoster.push(`${r.oldId} ${r.title}`);

        await client.query(
            `insert into jobs (company_id,posted_by_account_id,title,description,country,city,job_type,
         pay_min,pay_max,pay_unit,currency,skills,status,slug,needs_tagging,old_firebase_id,old_data,created_at,updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true,$15,$16,$17,$18)
       on conflict (old_firebase_id) do update set
         company_id=excluded.company_id, posted_by_account_id=excluded.posted_by_account_id,
         title=excluded.title, description=excluded.description, country=excluded.country, city=excluded.city,
         job_type=excluded.job_type, pay_min=excluded.pay_min, pay_max=excluded.pay_max,
         pay_unit=excluded.pay_unit, currency=excluded.currency, skills=excluded.skills,
         status=excluded.status, old_data=excluded.old_data, updated_at=now()`,
            [comp.rows[0]?.id ?? null, acc.rows[0]?.id ?? null, r.title, r.description, r.country, r.city,
            r.job_type, r.pay_min, r.pay_max, r.pay_unit, r.currency, r.skills, r.status, r.slug,
            r.oldId, r.old_data, r.created_at, r.updated_at]
        );
    }

    await client.query("commit");
    const c = await client.query("select job_type, count(*) from jobs group by job_type order by job_type");
    console.table(c.rows);
    console.log("Jobs with no matching company:", report.noCompany);
    console.log("Jobs with no matching poster account:", report.noPoster);
    console.log("Import finished");
} catch (err) {
    await client.query("rollback");
    console.error("Import failed, nothing was saved:", err.message);
} finally {
    await client.end();
    process.exit(0);
}