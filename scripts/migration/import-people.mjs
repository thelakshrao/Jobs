import pg from "pg";
import fs from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const COMMIT = process.argv.includes("--commit");

const key = JSON.parse(
    fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./service-account.json", "utf8")
);
initializeApp({ credential: cert(key) });
const db = getFirestore();

const clean = (v) => (typeof v === "string" ? v.trim() || null : v ?? null);
const phoneClean = (v) => {
    const s = clean(v);
    return s ? s.replace(/[\s-]/g, "") : null;
};
const toDate = (v) => {
    if (!v) return null;
    const d = v.toDate ? v.toDate() : new Date(v);
    return isNaN(d) ? null : d;
};

async function listAuthUsers() {
    const out = [];
    let token;
    do {
        const r = await getAuth().listUsers(1000, token);
        out.push(...r.users);
        token = r.pageToken;
    } while (token);
    return out;
}

async function readCollection(name) {
    const snap = await db.collection(name).get();
    const m = new Map();
    snap.forEach((d) => m.set(d.id, d.data()));
    return m;
}

const authUsers = new Map((await listAuthUsers()).map((u) => [u.uid, u]));
const users = await readCollection("users");
const employers = await readCollection("employers");
const staff = await readCollection("admin_staff");

const allUids = new Set([...authUsers.keys(), ...users.keys(), ...employers.keys(), ...staff.keys()]);

const plan = [];
const report = { notInAuth: [], skippedApplicant: [], slugDuplicates: [] };
const usedSlugs = new Set();

for (const uid of allUids) {
    const a = authUsers.get(uid);
    const u = users.get(uid);
    const e = employers.get(uid);
    const s = staff.get(uid);
    if (!a) report.notInAuth.push(uid);

    const email = (clean(a?.email) ?? clean(u?.email) ?? clean(e?.email) ?? clean(s?.email))?.toLowerCase() ?? null;
    const phone = phoneClean(u?.phone ?? e?.phone ?? s?.phone) ?? clean(a?.phoneNumber);
    const account = {
        firebase_uid: uid,
        email,
        phone,
        phone_country_code: clean(u?.countryCode ?? e?.dialCode),
        status: a?.disabled ? "disabled" : "active",
        created_at: toDate(a?.metadata?.creationTime) ?? toDate(u?.createdAt) ?? toDate(e?.createdAt) ?? toDate(s?.createdAt) ?? new Date(),
        last_login_at: toDate(a?.metadata?.lastSignInTime) ?? toDate(u?.lastLoginAt),
    };

    let applicant = null;
    if (u) {
        const onboardingDone = (u.about?.onboardingDone ?? u.onboardingDone) === true;
        const realApplicant = onboardingDone || (!e && !s);
        if (!realApplicant) {
            report.skippedApplicant.push(`${uid}  ${email}`);
        } else {
            let slug = clean(u.slug);
            if (slug && usedSlugs.has(slug)) {
                report.slugDuplicates.push(`${uid}  ${slug}`);
                slug = null;
            }
            if (slug) usedSlugs.add(slug);
            applicant = {
                full_name: clean(u.name),
                headline: clean(u.title) ?? clean(u.about?.currentRole),
                bio: clean(u.bio) ?? clean(u.about?.description),
                city: clean(u.city),
                state: clean(u.state),
                country: clean(u.country),
                location: clean(u.location),
                skills: Array.isArray(u.about?.skills) ? u.about.skills : Array.isArray(u.skills) ? u.skills : [],
                github_url: clean(u.github),
                linkedin_url: clean(u.linkedin),
                twitter_url: clean(u.twitter),
                portfolio_url: clean(u.portfolio),
                resume_url: clean(u.resumeURL) ?? clean(u.resume?.url),
                photo_url: clean(u.photoURL),
                slug,
                onboarding_status: onboardingDone ? "done" : "pending",
                old_data: JSON.stringify(u),
                created_at: toDate(u.createdAt) ?? new Date(),
            };
        }
    }

    const employer = e && {
        first_name: clean(e.firstName),
        last_name: clean(e.lastName),
        dial_code: clean(e.dialCode),
        phone: phoneClean(e.phone),
        bio: clean(e.bio),
        linkedin_url: clean(e.linkedin),
        github_url: clean(e.github),
        has_given_data_consent: e.dataConsent === true,
        status: clean(e.status) ?? "active",
        is_banned: e.isBanned === true || e.status === "banned",
        old_data: JSON.stringify(e),
        created_at: toDate(e.createdAt) ?? new Date(),
    };

    const admin = s && {
        display_name: clean(s.name),
        department: clean(s.department),
        roles: Array.isArray(s.roles) ? s.roles : [],
        employee_id: clean(s.employee_id),
        status: clean(s.status) ?? "active",
        old_data: JSON.stringify(s),
        created_at: toDate(s.createdAt) ?? new Date(),
    };

    plan.push({ uid, email, account, applicant, employer, admin });
}

// ---- Report ----
console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
console.log({
    accounts: plan.length,
    applicants: plan.filter((p) => p.applicant).length,
    employers: plan.filter((p) => p.employer).length,
    admin_team: plan.filter((p) => p.admin).length,
});
console.log("\nPeople with more than one role:");
console.table(
    plan
        .filter((p) => [p.applicant, p.employer, p.admin].filter(Boolean).length > 1)
        .map((p) => ({
            email: p.email,
            applicant: !!p.applicant,
            employer: !!p.employer,
            admin: !!p.admin,
        }))
);
console.log("\nUsers documents skipped as applicants (employer/staff only):", report.skippedApplicant);
console.log("Documents with no Firebase Auth user:", report.notInAuth);
console.log("Duplicate slugs set to empty:", report.slugDuplicates);

if (!COMMIT) {
    console.log("\nDry run finished. Check the numbers, then run again with --commit.");
    process.exit(0);
}

// ---- Write ----
const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});

async function upsert(table, conflict, row, touch = true) {
    const cols = Object.keys(row);
    const ph = cols.map((_, i) => `$${i + 1}`).join(",");
    const upd = cols.filter((c) => c !== conflict).map((c) => `${c} = excluded.${c}`);
    if (touch) upd.push("updated_at = now()");
    const r = await client.query(
        `insert into ${table} (${cols.join(",")}) values (${ph})
     on conflict (${conflict}) do update set ${upd.join(", ")}
     returning ${conflict}`,
        cols.map((c) => row[c])
    );
    return r.rows[0];
}

await client.connect();
try {
    await client.query("begin");
    await client.query("alter table admin_team add column if not exists employee_id text unique");

    for (const p of plan) {
        const acc = await client.query(
            `insert into accounts (firebase_uid, email, phone, phone_country_code, status, created_at, last_login_at)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (firebase_uid) do update set
         email = excluded.email, phone = excluded.phone,
         phone_country_code = excluded.phone_country_code,
         status = excluded.status, last_login_at = excluded.last_login_at
       returning id`,
            [
                p.account.firebase_uid, p.account.email, p.account.phone,
                p.account.phone_country_code, p.account.status,
                p.account.created_at, p.account.last_login_at,
            ]
        );
        const accountId = acc.rows[0].id;
        if (p.applicant) await upsert("applicants", "account_id", { account_id: accountId, ...p.applicant });
        if (p.employer) await upsert("employers", "account_id", { account_id: accountId, ...p.employer });
        if (p.admin) await upsert("admin_team", "account_id", { account_id: accountId, ...p.admin });
    }

    await client.query("commit");
    for (const t of ["accounts", "applicants", "employers", "admin_team"]) {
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