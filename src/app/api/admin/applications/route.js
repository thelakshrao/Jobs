import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireAdmin } from "@/lib/requireAdmin";

function shapeApp(r) {
    const old = r.old_data || {};
    const loc = [r.city, r.state, r.country].filter(Boolean).join(", ") || r.location || "";
    return {
        id: r.id,
        status: r.status || "Applied",
        appliedAt: r.applied_at,
        statusUpdatedAt: r.status_updated_at,
        name: old.applicantName || r.full_name || "Applicant",
        email: old.applicantEmail || r.email || "",
        phone: old.applicantPhone || r.phone || "",
        location: old.applicantLocation || loc,
        headline: r.headline || "",
        skills: Array.isArray(r.skills) ? r.skills : [],
        photoUrl: r.photo_url || old.applicantPhotoURL || "",
        slug: r.slug || old.applicantSlug || "",
        resumeUrl: r.resume_url || "",
        notes: Array.isArray(old.notes) ? old.notes : [],
    };
}

// GET /api/admin/applications?jobId=...
// Returns the staff-posted jobs (with applicant counts) and the applications of one job.
// jobId can be a new job id or an old Firebase job id.
export async function GET(req) {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

    try {
        const wanted = new URL(req.url).searchParams.get("jobId") || "";

        const jobsRes = await query(
            `select j.id, j.old_firebase_id, j.title, j.status, j.created_at,
              c.name as company_name,
              (select count(*)::int from job_applications ja where ja.job_id = j.id) as applicants
         from jobs j
         left join companies c on c.id = j.company_id
        where (j.old_data->>'postedByAdmin') = 'true'
           or exists (select 1 from admin_team t where t.account_id = j.posted_by_account_id)
        order by j.created_at desc`,
        );
        const jobs = jobsRes.rows.map((j) => ({
            id: j.id,
            title: j.title,
            status: j.status,
            companyName: j.company_name || "",
            applicants: j.applicants,
            createdAt: j.created_at,
            oldId: j.old_firebase_id,
        }));

        const active =
            jobs.find((j) => j.id === wanted || (wanted && j.oldId === wanted)) ||
            jobs.find((j) => j.applicants > 0) ||
            jobs[0] ||
            null;

        let applications = [];
        if (active) {
            const r = await query(
                `select ja.id, ja.status, ja.resume_url, ja.applied_at, ja.status_updated_at, ja.old_data,
                a.full_name, a.headline, a.city, a.state, a.country, a.location,
                a.photo_url, a.slug, a.skills,
                acc.email, acc.phone
           from job_applications ja
           left join applicants a on a.account_id = ja.applicant_id
           left join accounts acc on acc.id = ja.applicant_id
          where ja.job_id = $1
          order by ja.applied_at desc`,
                [active.id],
            );
            applications = r.rows.map(shapeApp);
        }

        return NextResponse.json({ jobs, activeJobId: active?.id || "", applications });
    } catch (err) {
        console.error("admin applications error:", err);
        return NextResponse.json({ error: "Could not load applicants" }, { status: 500 });
    }
}