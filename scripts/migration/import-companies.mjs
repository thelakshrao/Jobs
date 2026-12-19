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
const slugify = (s) =>
    (s || "company").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "company";
const teamRole = (r) => {
    const x = (r || "").toString().toLowerCase();
    return x === "owner" || x === "admin" ? x : "recruiter";
};

const companies = new Map();
(await db.collection("companies").get()).forEach((d) => companies.set(d.id, d.data()));
const employers = new Map();
(await db.collection("employers").get()).forEach((d) => employers.set(d.id, d.data()));

const usedSlugs = new Set();
const companyRows = [];
for (const [id, c] of companies) {
    let base = slugify(c.company), slug = base, n = 2;
    while (usedSlugs.has(slug)) slug = `${base}-${n++}`;
    usedSlugs.add(slug);
    companyRows.push({
        old_firebase_id: id,
        owner_uid: id,
        name: clean(c.company),
        description: clean(c.description),
        industry: clean(c.industry),
        website: clean(c.website),
        location: clean(c.location),
        logo_url: clean(c.logoURL) ?? clean(c.logo),
        contact_email: clean(c.email)?.toLowerCase() ?? null,
        is_verified: c.verified === true,
        slug,
        old_data: JSON.stringify(c),
        created_at: toDate(c.createdAt) ?? new Date(),
        updated_at: toDate(c.updatedAt) ?? new Date(),
    });
}

const teamRows = [];
const noCompany = [];
for (const [uid, e] of employers) {
    const cid = clean(e.companyId);
    if (!cid) continue;
    if (!companies.has(cid)) { noCompany.push(`${uid} -> ${cid}`); continue; }
    teamRows.push({
        company_old_id: cid,
        employer_uid: uid,
        role: uid === cid ? "owner" : teamRole(e.companyRole),
        joined_at: toDate(e.createdAt) ?? new Date(),
    });
}

console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
console.log({ companies: companyRows.length, company_team: teamRows.length });
console.table(companyRows.map((r) => ({ name: r.name, slug: r.slug, verified: r.is_verified, email: r.contact_email })));
console.log("Employers pointing to a missing company:", noCompany);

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
    create table if not exists companies (
      id uuid primary key default gen_random_uuid(),
      owner_account_id uuid references accounts(id) on delete set null,
      name text,
      description text,
      industry text,
      website text,
      location text,
      logo_url text,
      contact_email text,
      is_verified boolean not null default false,
      slug text unique,
      old_firebase_id text unique,
      old_data jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create table if not exists company_team (
      company_id uuid not null references companies(id) on delete cascade,
      employer_id uuid not null references employers(account_id) on delete cascade,
      role text not null default 'recruiter' check (role in ('owner','admin','recruiter')),
      joined_at timestamptz not null default now(),
      primary key (company_id, employer_id)
    );
  `);

    const idByOld = new Map();
    for (const r of companyRows) {
        const acc = await client.query("select id from accounts where firebase_uid = $1", [r.owner_uid]);
        const ownerId = acc.rows[0]?.id ?? null;
        const res = await client.query(
            `insert into companies (owner_account_id,name,description,industry,website,location,logo_url,contact_email,is_verified,slug,old_firebase_id,old_data,created_at,updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       on conflict (old_firebase_id) do update set
         owner_account_id=excluded.owner_account_id, name=excluded.name, description=excluded.description,
         industry=excluded.industry, website=excluded.website, location=excluded.location,
         logo_url=excluded.logo_url, contact_email=excluded.contact_email, is_verified=excluded.is_verified,
         old_data=excluded.old_data, updated_at=now()
       returning id`,
            [ownerId, r.name, r.description, r.industry, r.website, r.location, r.logo_url, r.contact_email,
                r.is_verified, r.slug, r.old_firebase_id, r.old_data, r.created_at, r.updated_at]
        );
        idByOld.set(r.old_firebase_id, res.rows[0].id);
    }

    for (const t of teamRows) {
        const acc = await client.query("select id from accounts where firebase_uid = $1", [t.employer_uid]);
        const employerId = acc.rows[0]?.id;
        if (!employerId) continue;
        await client.query(
            `insert into company_team (company_id, employer_id, role, joined_at)
       values ($1,$2,$3,$4)
       on conflict (company_id, employer_id) do update set role = excluded.role`,
            [idByOld.get(t.company_old_id), employerId, t.role, t.joined_at]
        );
    }

    await client.query("commit");
    for (const t of ["companies", "company_team"]) {
        const c = await client.query(`select count(*) from ${t}`);
        console.log(t, c.rows[0].count);
    }
    console.log("Import finished");
} catch (err) {
    await client.query("rollback");
    console.error("Import failed, nothing was saved:", err.message);
} finally {
    await client.end();
}