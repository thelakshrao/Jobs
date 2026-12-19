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

const apps = [];
(await db.collection("applications").get()).forEach((x) => apps.push({ id: x.id, d: x.data() }));
const saved = [];
(await db.collection("savedJobs").get()).forEach((x) => saved.push({ id: x.id, d: x.data() }));

const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});
await client.connect();

const jobMap = new Map();
for (const r of (await client.query("select id, company_id, old_firebase_id from jobs")).rows) {
    jobMap.set(r.old_firebase_id, r);
}
const findJob = (jobId) => jobMap.get(jobId) ?? jobMap.get(`project_${jobId}`) ?? null;

const applicantMap = new Map();
for (const r of (await client.query(
    "select a.firebase_uid, p.account_id from accounts a join applicants p on p.account_id = a.id"
)).rows) applicantMap.set(r.firebase_uid, r.account_id);

const companyMap = new Map();
for (const r of (await client.query("select id, old_firebase_id from companies")).rows)
    companyMap.set(r.old_firebase_id, r.id);

const appRows = [];
const savedRows = [];
const skipped = { apps: [], saved: [] };

for (const { id, d } of apps) {
    const job = findJob(clean(d.jobId) ?? clean(d.projectId));
    const applicant = applicantMap.get(clean(d.applicantUid));
    if (!job || !applicant) {
        skipped.apps.push(`${id} job:${!!job} applicant:${!!applicant} (${d.jobTitle ?? ""})`);
        continue;
    }
    appRows.push({
        old_id: id,
        job_id: job.id,
        applicant_id: applicant,
        company_id: companyMap.get(clean(d.companyId)) ?? job.company_id ?? null,
        status: clean(d.status) ?? "Applied",
        resume_url: clean(d.resumeURL),
        applied_at: toDate(d.appliedAt) ?? toDate(d.createdAt) ?? new Date(),
        status_updated_at: toDate(d.statusUpdatedAt),
        old_data: JSON.stringify(d),
    });
}

for (const { id, d } of saved) {
    const job = findJob(clean(d.jobId));
    const applicant = applicantMap.get(clean(d.applicantUid));
    if (!job || !applicant) {
        skipped.saved.push(`${id} job:${!!job} applicant:${!!applicant}`);
        continue;
    }
    savedRows.push({ applicant_id: applicant, job_id: job.id, saved_at: toDate(d.savedAt) ?? new Date() });
}

console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
console.log({
    applications_found: apps.length, applications_to_import: appRows.length,
    saved_found: saved.length, saved_to_import: savedRows.length,
});
const byStatus = {};
appRows.forEach((r) => (byStatus[r.status] = (byStatus[r.status] || 0) + 1));
console.log("Applications by status:", byStatus);
console.log("Skipped applications:", skipped.apps);
console.log("Skipped saved jobs:", skipped.saved);

if (!COMMIT) {
    console.log("\nDry run finished. If the numbers look right, run again with --commit.");
    await client.end();
    process.exit(0);
}

try {
    await client.query("begin");
    await client.query(`
    create table if not exists job_applications (
      id uuid primary key default gen_random_uuid(),
      job_id uuid not null references jobs(id) on delete cascade,
      applicant_id uuid not null references applicants(account_id) on delete cascade,
      company_id uuid references companies(id) on delete set null,
      status text not null default 'Applied',
      resume_url text,
      applied_at timestamptz not null default now(),
      status_updated_at timestamptz,
      old_firebase_id text unique,
      old_data jsonb,
      unique (job_id, applicant_id)
    );
    create table if not exists saved_jobs (
      applicant_id uuid not null references applicants(account_id) on delete cascade,
      job_id uuid not null references jobs(id) on delete cascade,
      saved_at timestamptz not null default now(),
      primary key (applicant_id, job_id)
    );
  `);

    for (const r of appRows) {
        await client.query(
            `insert into job_applications (job_id,applicant_id,company_id,status,resume_url,applied_at,status_updated_at,old_firebase_id,old_data)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (job_id, applicant_id) do update set
         company_id=excluded.company_id, status=excluded.status, resume_url=excluded.resume_url,
         status_updated_at=excluded.status_updated_at, old_data=excluded.old_data`,
            [r.job_id, r.applicant_id, r.company_id, r.status, r.resume_url, r.applied_at,
            r.status_updated_at, r.old_id, r.old_data]
        );
    }
    for (const r of savedRows) {
        await client.query(
            `insert into saved_jobs (applicant_id, job_id, saved_at) values ($1,$2,$3)
       on conflict (applicant_id, job_id) do update set saved_at = excluded.saved_at`,
            [r.applicant_id, r.job_id, r.saved_at]
        );
    }
    await client.query("commit");
    for (const t of ["job_applications", "saved_jobs"]) {
        const c = await client.query(`select count(*) from ${t}`);
        console.log(t, c.rows[0].count);
    }
    console.log("Import finished");
} catch (err) {
    await client.query("rollback");
    console.error("Import failed, nothing was saved:", err.message);
} finally {
    await client.end();
    process.exit(0);
}