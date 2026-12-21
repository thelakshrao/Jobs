import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { shapeJob } from "@/lib/shapers";

// Public list of open jobs (the dashboard shows jobs to visitors who are not logged in).
export async function GET() {
    try {
        const r = await query(
            `select j.*, c.name as company_name, c.logo_url as company_logo,
        (select count(*)::int from job_applications ja where ja.job_id = j.id) as applicants
         from jobs j
         left join companies c on c.id = j.company_id
        where lower(j.status) = 'open'
        order by j.created_at desc`,
        );
        return NextResponse.json({ jobs: r.rows.map(shapeJob) });
    } catch (err) {
        console.error("jobs error:", err);
        return NextResponse.json({ error: "Could not load jobs" }, { status: 500 });
    }
}