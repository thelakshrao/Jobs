import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { ownsResume } from "@/lib/azureBlob";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function accountOf(user) {
    const r = await query("select id from accounts where firebase_uid = $1", [user.uid]);
    return r.rows[0]?.id || null;
}

// GET /api/applications?jobId=...  ->  { applied: true | false }
export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const jobId = new URL(req.url).searchParams.get("jobId") || "";
        if (!UUID.test(jobId)) return NextResponse.json({ error: "Invalid job" }, { status: 400 });
        const me = await accountOf(user);
        if (!me) return NextResponse.json({ applied: false });

        const r = await query(
            "select 1 from job_applications where job_id = $1 and applicant_id = $2 limit 1",
            [jobId, me],
        );
        return NextResponse.json({ applied: r.rows.length > 0 });
    } catch (err) {
        console.error("applications GET error:", err);
        return NextResponse.json({ error: "Could not check application" }, { status: 500 });
    }
}

// POST: apply to a job. Body: { jobId, name, email, phone, location, resumeUrl }
export async function POST(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const b = await req.json();
        if (!UUID.test(String(b.jobId || ""))) {
            return NextResponse.json({ error: "Invalid job" }, { status: 400 });
        }
        const name = String(b.name || "").trim();
        const email = String(b.email || "").trim();
        const phone = String(b.phone || "").replace(/\s+/g, " ").trim();
        const location = String(b.location || "").trim();
        const resumeUrl = b.resumeUrl ? String(b.resumeUrl) : null;

        if (!name || !email) return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
        if (phone.replace(/\D/g, "").length < 7) {
            return NextResponse.json({ error: "A valid phone number is required." }, { status: 400 });
        }

        const me = await accountOf(user);
        if (!me) return NextResponse.json({ error: "Account not found" }, { status: 404 });

        const hasProfile = await query("select 1 from applicants where account_id = $1", [me]);
        if (!hasProfile.rows.length) {
            return NextResponse.json({ error: "Only job seekers can apply" }, { status: 403 });
        }

        if (resumeUrl && !(await ownsResume(me, resumeUrl))) {
            return NextResponse.json({ error: "Invalid resume" }, { status: 400 });
        }

        const job = await query(
            `select j.id, j.title, j.company_id, j.status, c.name as company_name
         from jobs j left join companies c on c.id = j.company_id
        where j.id = $1`,
            [b.jobId],
        );
        if (!job.rows.length) return NextResponse.json({ error: "Job not found" }, { status: 404 });
        const j = job.rows[0];
        if (String(j.status || "").toLowerCase() !== "open") {
            return NextResponse.json({ error: "This job is closed" }, { status: 400 });
        }

        const dup = await query(
            "select 1 from job_applications where job_id = $1 and applicant_id = $2 limit 1",
            [j.id, me],
        );
        if (dup.rows.length) return NextResponse.json({ error: "Already applied" }, { status: 409 });

        // Contact details typed in the apply form are kept with the application.
        const snapshot = {
            applicantName: name,
            applicantEmail: email,
            applicantPhone: phone,
            applicantLocation: location,
            jobTitle: j.title,
            companyName: j.company_name || "",
        };
        await query(
            `insert into job_applications
         (id, job_id, applicant_id, company_id, status, resume_url, applied_at, status_updated_at, old_data)
       values (gen_random_uuid(), $1, $2, $3, 'Applied', $4, now(), now(), $5::jsonb)`,
            [j.id, me, j.company_id, resumeUrl, JSON.stringify(snapshot)],
        );

        await query("update accounts set phone = $2 where id = $1 and (phone is null or phone = '')", [me, phone]);

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("applications POST error:", err);
        return NextResponse.json({ error: "Could not submit application" }, { status: 500 });
    }
}