import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

async function requireActiveAdmin(user) {
    const res = await query(
        `SELECT a.status
         FROM admin_team a
         INNER JOIN accounts acc ON acc.id = a.account_id
         WHERE acc.firebase_uid = $1
         LIMIT 1`,
        [user.uid]
    );
    return res.rows[0]?.status === "active";
}

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const [jobsCount, employersCount, applicantsCount, draftCount] = await Promise.all([
            query(`SELECT COUNT(*)::int AS c FROM jobs`),
            query(`SELECT COUNT(*)::int AS c FROM employers`),
            query(`SELECT COUNT(*)::int AS c FROM applicants`),
            query(`SELECT COUNT(*)::int AS c FROM jobs WHERE status = 'Draft'`),
        ]);

        const today = new Date().toISOString().split("T")[0];

        await query(
            `UPDATE jobs
             SET status = 'Closed',
                 updated_at = NOW()
             WHERE status = 'Open'
               AND old_data->>'applicationDeadline' IS NOT NULL
               AND old_data->>'applicationDeadline' < $1`,
            [today]
        );

        const recentJobsRes = await query(
            `SELECT j.*,
                    e.old_data->>'companyName' AS employer_company_name,
                    (SELECT COUNT(*)::int FROM job_applications ja WHERE ja.job_id = j.id) AS applicants_count
             FROM jobs j
             LEFT JOIN employers e ON e.account_id = j.posted_by_account_id
             ORDER BY j.created_at DESC NULLS LAST
             LIMIT 8`
        );

        const recentJobs = recentJobsRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                ...old,
                ...r,
                id: r.id,
                title: r.title || old.title || "Untitled",
                companyName: old.companyName || r.employer_company_name || "—",
                department: old.department || "General",
                status: r.status || old.status || "—",
                applicants: Number(r.applicants_count ?? old.applicants ?? 0),
                applicationDeadline: old.applicationDeadline || null,
                createdAt: r.created_at || old.createdAt || null,
            };
        });

        const [appsRes, jobEventsRes] = await Promise.all([
            query(
                `SELECT ap.id,
                        ap.applied_at,
                        ap.old_data,
                        j.title AS job_title,
                        COALESCE(j.old_data->>'companyName', e.old_data->>'companyName') AS company_name,
                        COALESCE(a.full_name, NULLIF(TRIM(CONCAT(a.first_name, ' ', a.last_name)), '')) AS candidate_name
                 FROM job_applications ap
                 LEFT JOIN jobs j ON j.id = ap.job_id
                 LEFT JOIN employers e ON e.account_id = j.posted_by_account_id
                 LEFT JOIN applicants a ON a.account_id = ap.applicant_id
                 ORDER BY ap.applied_at DESC NULLS LAST
                 LIMIT 30`
            ),
            query(
                `SELECT j.id,
                        j.title,
                        j.created_at,
                        j.old_data,
                        COALESCE(j.old_data->>'companyName', e.old_data->>'companyName') AS company_name
                 FROM jobs j
                 LEFT JOIN employers e ON e.account_id = j.posted_by_account_id
                 ORDER BY j.created_at DESC NULLS LAST
                 LIMIT 30`
            ),
        ]);

        const appEvents = appsRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                type: "application",
                id: r.id,
                text: `${r.candidate_name || old.applicantName || "Someone"} applied to ${r.job_title || old.jobTitle || "a job"
                    } at ${r.company_name || old.companyName || "a company"}`,
                time: r.applied_at || old.appliedAt || null,
            };
        });

        const jobEvents = jobEventsRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                type: "job",
                id: r.id,
                text: `${r.company_name || old.companyName || "An employer"} posted a new job: ${r.title || old.title || "Untitled"
                    }`,
                time: r.created_at || old.createdAt || null,
            };
        });

        const recentActivity = [...appEvents, ...jobEvents]
            .filter((e) => e.time)
            .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
            .slice(0, 30);

        return NextResponse.json({
            stats: {
                totalJobs: jobsCount.rows[0]?.c || 0,
                totalEmployers: employersCount.rows[0]?.c || 0,
                totalApplicants: applicantsCount.rows[0]?.c || 0,
                draftJobs: draftCount.rows[0]?.c || 0,
            },
            recentJobs,
            recentActivity,
        });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}