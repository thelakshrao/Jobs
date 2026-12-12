// Check:  node scripts/audit.mjs
// Fix:    node scripts/audit.mjs --fix
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const key = JSON.parse(readFileSync("serviceAccountKey.json", "utf8"));
initializeApp({ credential: cert(key) });
const db = getFirestore();
const FIX = process.argv.includes("--fix");

const load = async (name) => (await db.collection(name).get()).docs;

const [applications, legacy, jobs, projects, employers, users] =
    await Promise.all(
        ["applications", "projectApplications", "jobs", "projects", "employers", "users"].map(load)
    );

const apps = [...applications, ...legacy].map((d) => ({ id: d.id, ...d.data() }));

console.log(`\nProject: ${key.project_id}`);
console.table({
    applications: apps.length,
    "people who applied": new Set(apps.map((a) => a.applicantUid).filter(Boolean)).size,
    "user profiles": users.length,
    "employer accounts": employers.length,
    jobs: jobs.length,
    projects: projects.length,
});

const postIds = new Set([...jobs, ...projects].map((d) => d.id));
const unlinked = apps.filter((a) => !a.jobId && !a.projectId);
const orphans = apps.filter(
    (a) => (a.jobId || a.projectId) && !postIds.has(a.jobId || a.projectId)
);

const wrong = [];
for (const post of [...jobs, ...projects]) {
    const mine = apps.filter((a) => (a.jobId || a.projectId) === post.id);
    const stored = post.data().applicants ?? 0;
    if (stored !== mine.length) {
        wrong.push({ ref: post.ref, title: post.data().title, stored, actual: mine.length });
    }
    const uids = mine.map((a) => a.applicantUid);
    if (new Set(uids).size !== uids.length) {
        console.log(`Same person applied twice: ${post.data().title} (${post.id})`);
    }
}

console.log("\nWrong applicant counts:");
console.table(
    wrong.map((w) => ({ id: w.ref.id, title: w.title, stored: w.stored, actual: w.actual }))
);
if (orphans.length) console.log("Applications for deleted posts:", orphans.map((a) => a.id));
if (unlinked.length) console.log("Applications with no jobId/projectId:", unlinked.map((a) => a.id));

if (!FIX) {
    console.log("\nNothing was changed. Run again with --fix to correct the counts.");
} else if (unlinked.length) {
    console.log("\nNot fixing: some applications can't be matched to a post.");
} else {
    for (const w of wrong) await w.ref.update({ applicants: w.actual });
    console.log(`\nFixed ${wrong.length} count(s).`);
}