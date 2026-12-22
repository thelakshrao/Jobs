import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

async function requireActiveAdmin(user) {
    const res = await query(
        `SELECT a.status FROM admin_team a INNER JOIN accounts acc ON acc.id = a.account_id WHERE acc.firebase_uid = $1 LIMIT 1`,
        [user.uid]
    );
    return res.rows[0]?.status === "active";
}

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const [appsRes, jobsRes] = await Promise.all([
            query(`
                SELECT ja.id, ja.job_id, ja.status, ja.applied_at, ja.status_updated_at, ja.old_data,
                       j.title AS job_title, j.posted_by_account_id, j.old_data->>'companyName' AS company_name
                FROM job_applications ja
                LEFT JOIN jobs j ON j.id = ja.job_id
            `),
            query(`
                SELECT j.id, j.title, j.status, j.posted_by_account_id, j.old_data
                FROM jobs j
            `),
        ]);

        const applications = appsRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                id: r.id,
                jobId: r.job_id,
                jobTitle: r.job_title || old.jobTitle || "Untitled",
                employerUid: r.posted_by_account_id || old.employerUid || "",
                companyName: r.company_name || old.companyName || "—",
                status: r.status || old.status || "Applied",
                appliedAt: r.applied_at || old.appliedAt || null,
                statusUpdatedAt: r.status_updated_at || old.statusUpdatedAt || null,
                hiredAt: old.hiredAt || null,
                interviewingAt: old.interviewingAt || null,
                rejectedAt: old.rejectedAt || null,
            };
        });

        const jobs = jobsRes.rows.map((j) => {
            const old = j.old_data || {};
            return {
                id: j.id,
                title: j.title || old.title || "Untitled",
                status: j.status || old.status || "Open",
                employerUid: j.posted_by_account_id || old.employerUid || "",
                companyName: old.companyName || "—",
            };
        });

        return NextResponse.json({ applications, jobs });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}