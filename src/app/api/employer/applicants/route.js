import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { searchParams } = new URL(req.url);
        const jobId = searchParams.get("jobId");

        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) {
            return NextResponse.json({ employer: null, jobs: [], applications: [] });
        }

        const empRes = await query(
            `SELECT e.*,
              c.id AS company_id,
              c.name AS company,
              c.logo_url
       FROM employers e
       LEFT JOIN companies c ON c.owner_account_id = e.account_id
       WHERE e.account_id = $1
       LIMIT 1`,
            [accountId]
        );
        const empRow = empRes.rows[0] || null;
        if (!empRow) {
            return NextResponse.json({ employer: null, jobs: [], applications: [] });
        }

        const employer = {
            ...empRow,
            companyRole: empRow.old_data?.companyRole || "Owner",
        };

        const jobsRes = await query(
            `SELECT j.*
       FROM jobs j
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE j.posted_by_account_id = $1 OR c.owner_account_id = $1
       ORDER BY j.created_at DESC`,
            [accountId]
        );

        const jobs = jobsRes.rows.map((r) => ({
            ...(r.old_data || {}),
            id: r.id,
            title: r.title,
            description: r.description,
            status: r.status || "open",
            type: r.job_type || "job",
            hiringTrack: r.old_data?.hiringTrack || "professional",
            location: [r.city, r.country].filter(Boolean).join(", "),
            city: r.city,
            country: r.country,
            skills: r.skills || [],
            createdAt: r.created_at,
        }));

        const params = [accountId];
        let jobFilter = "";
        if (jobId) {
            params.push(jobId);
            jobFilter = `AND a.job_id = $${params.length}`;
        }

        const appRes = await query(
            `SELECT
         a.id,
         a.job_id,
         a.applicant_id,
         a.company_id,
         a.status,
         a.resume_url,
         a.applied_at,
         a.status_updated_at,
         a.old_data,
         j.title AS job_title,
         j.city AS job_city,
         j.country AS job_country,
         j.old_data->>'hiringTrack' AS hiring_track,
         u.full_name,
         u.first_name,
         u.last_name,
         u.headline AS user_headline,
         u.bio AS user_bio,
         u.city AS user_city,
         u.country AS user_country,
         u.location AS user_location,
         u.skills AS user_skills,
         u.photo_url AS user_photo,
         u.resume_url AS user_resume_url,
         u.slug AS user_slug,
         u.old_data AS user_old_data,
         acc.email AS user_email
       FROM job_applications a
       INNER JOIN jobs j ON j.id = a.job_id
       LEFT JOIN companies c ON c.id = j.company_id
       LEFT JOIN applicants u ON u.account_id = a.applicant_id
       LEFT JOIN accounts acc ON acc.id = a.applicant_id
       WHERE (j.posted_by_account_id = $1 OR c.owner_account_id = $1)
       ${jobFilter}
       ORDER BY a.applied_at DESC`,
            params
        );

        const applications = appRes.rows.map((r) => {
            const nameFromParts = `${r.first_name || ""} ${r.last_name || ""}`.trim();
            const oldApp = r.old_data || {};
            const oldUser = r.user_old_data || {};
            const resumeURL = r.resume_url || r.user_resume_url || oldApp.resumeURL || oldApp.resumeUrl || "";
            return {
                ...oldApp,
                id: r.id,
                jobId: r.job_id,
                applicantId: r.applicant_id,
                companyId: r.company_id,
                status: r.status || "Applied",
                resumeURL,
                resumeUrl: resumeURL,
                appliedAt: r.applied_at,
                statusUpdatedAt: r.status_updated_at,
                jobTitle: r.job_title || "",
                applicantName: r.full_name || nameFromParts || oldApp.applicantName || "Applicant",
                applicantPhotoURL: r.user_photo || oldApp.applicantPhotoURL || oldApp.applicantPhoto || "",
                applicantEmail: r.user_email || oldApp.applicantEmail || oldUser.email || "",
                applicantPhone: oldApp.applicantPhone || oldUser.phone || "",
                applicantLocation: r.user_location || [r.user_city, r.user_country].filter(Boolean).join(", ") || oldApp.applicantLocation || "",
                applicationViewedAt: oldApp.applicationViewedAt || null,
                notes: Array.isArray(oldApp.notes) ? oldApp.notes : [],
                profile: {
                    ...oldUser,
                    name: r.full_name || nameFromParts || oldUser.name || "Applicant",
                    fullName: r.full_name || nameFromParts || "",
                    headline: r.user_headline || oldUser.headline || "",
                    bio: r.user_bio || oldUser.bio || "",
                    city: r.user_city || oldUser.city || "",
                    country: r.user_country || oldUser.country || "",
                    photoURL: r.user_photo || oldUser.photoURL || "",
                    skills: r.user_skills || oldUser.skills || [],
                    slug: r.user_slug || "",
                },
            };
        });

        return NextResponse.json({ employer, jobs, applications });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}