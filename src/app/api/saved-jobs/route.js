import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Save or unsave a job for the logged-in job seeker.
// Body: { jobId, saved: true | false }
export async function PUT(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const { jobId, saved } = await req.json();
        if (!UUID.test(String(jobId || ""))) {
            return NextResponse.json({ error: "Invalid job" }, { status: 400 });
        }

        const acc = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (!acc.rows.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
        const accountId = acc.rows[0].id;

        if (saved) {
            await query(
                `insert into saved_jobs (applicant_id, job_id, saved_at)
         select $1::uuid, $2::uuid, now()
          where not exists (select 1 from saved_jobs where applicant_id = $1::uuid and job_id = $2::uuid)`,
                [accountId, jobId],
            );
        } else {
            await query("delete from saved_jobs where applicant_id = $1 and job_id = $2", [accountId, jobId]);
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("saved-jobs error:", err);
        return NextResponse.json({ error: "Could not update saved jobs" }, { status: 500 });
    }
}