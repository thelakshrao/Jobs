import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function POST(request) {
    try {
        const user = await requireUser(request);
        const { projectIds, fullName, mobile, email, photoURL, slug } = await request.json();

        if (!Array.isArray(projectIds) || projectIds.length === 0) {
            return NextResponse.json({ error: "Select at least one project" }, { status: 400 });
        }

        const applicantUid = user?.uid || null;

        if (applicantUid) {
            const dup = await query(
                `SELECT project_id FROM applications
         WHERE applicant_uid = $1 AND project_id = ANY($2)`,
                [applicantUid, projectIds]
            );
            if (dup.rows.length > 0) {
                return NextResponse.json(
                    { error: `Already applied to ${dup.rows.length} selected project(s)` },
                    { status: 409 }
                );
            }
        }

        const pRes = await query(
            `SELECT * FROM projects WHERE id = ANY($1)`,
            [projectIds]
        );

        await Promise.all(
            pRes.rows.map(async (p) => {
                const appId = crypto.randomUUID();
                await query(
                    `INSERT INTO applications
             (id, type, project_id, project_title, employer_uid, company_id,
              applicant_uid, applicant_name, applicant_email, applicant_phone,
              applicant_location, applicant_photo_url, applicant_slug, status, applied_at)
           VALUES ($1, 'project', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'Applied', NOW())`,
                    [
                        appId,
                        p.id,
                        p.title || "",
                        p.employer_uid || null,
                        p.company_id || p.employer_uid || null,
                        applicantUid,
                        fullName || "",
                        email || user?.email || "",
                        mobile || "",
                        p.state ? `${p.location || ""}, ${p.state}` : p.location || "",
                        photoURL || "",
                        slug || "",
                    ]
                );
                await query(
                    `UPDATE projects SET applicants = COALESCE(applicants, 0) + 1 WHERE id = $1`,
                    [p.id]
                );
            })
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("projects/apply POST error:", err);
        return NextResponse.json({ error: "Submission failed. Please try again." }, { status: 500 });
    }
}