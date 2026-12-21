import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { shapeJob } from "@/lib/shapers";

const has = (v) => v !== null && v !== undefined && v !== "";
const pick = (v, fallback) => (has(v) ? v : fallback);

function shapeApplication(r, uid) {
    const old = r.old_data || {};
    return {
        ...old,
        id: r.id,
        jobId: r.job_id,
        jobTitle: pick(r.job_title, old.jobTitle),
        companyName: pick(r.company_name, old.companyName),
        applicantUid: uid,
        status: r.status || "Applied",
        appliedAt: r.applied_at,
        statusUpdatedAt: r.status_updated_at,
        resumeURL: r.resume_url || old.resumeURL || "",
    };
}

// The logged-in job seeker's saved jobs, applications, and the jobs behind them.
export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const acc = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (!acc.rows.length) return NextResponse.json({ jobs: [], savedJobIds: [], applications: [] });
        const me = acc.rows[0].id;

        const saved = await query(
            "select job_id from saved_jobs where applicant_id = $1 order by saved_at desc",
            [me],
        );

        const apps = await query(
            `select ja.id, ja.job_id, ja.status, ja.resume_url, ja.applied_at, ja.status_updated_at, ja.old_data,
              j.title as job_title, c.name as company_name
         from job_applications ja
         left join jobs j on j.id = ja.job_id
         left join companies c on c.id = j.company_id
        where ja.applicant_id = $1
        order by ja.applied_at desc`,
            [me],
        );

        const jobs = await query(
            `select j.*, c.name as company_name, c.logo_url as company_logo,
              (select count(*)::int from job_applications ja where ja.job_id = j.id) as applicants
         from jobs j
         left join companies c on c.id = j.company_id
        where j.id in (select job_id from saved_jobs where applicant_id = $1)
           or j.id in (select job_id from job_applications where applicant_id = $1)`,
            [me],
        );

        return NextResponse.json({
            jobs: jobs.rows.map(shapeJob),
            savedJobIds: saved.rows.map((s) => s.job_id),
            applications: apps.rows.map((r) => shapeApplication(r, user.uid)),
        });
    } catch (err) {
        console.error("my-jobs error:", err);
        return NextResponse.json({ error: "Could not load your jobs" }, { status: 500 });
    }
}