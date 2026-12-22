import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) {
            return NextResponse.json({ employer: null, applicants: [] });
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
        const employer = empRes.rows[0] || null;

        const appRes = await query(
            `SELECT
         a.applicant_id AS uid,
         a.status,
         a.applied_at,
         j.title AS job_title,
         u.full_name,
         u.first_name,
         u.last_name,
         u.photo_url,
         u.slug,
         u.headline
       FROM job_applications a
       INNER JOIN jobs j ON j.id = a.job_id
       LEFT JOIN companies c ON c.id = j.company_id
       LEFT JOIN applicants u ON u.account_id = a.applicant_id
       WHERE j.posted_by_account_id = $1 OR c.owner_account_id = $1
       ORDER BY a.applied_at DESC`,
            [accountId]
        );

        const byUid = new Map();
        for (const r of appRes.rows) {
            if (!r.uid) continue;
            const ms = r.applied_at ? new Date(r.applied_at).getTime() : 0;
            const isShortlisted = (r.status || "").toLowerCase().includes("shortlist");
            const fullName = r.full_name || `${r.first_name || ""} ${r.last_name || ""}`.trim() || "Applicant";

            if (!byUid.has(r.uid)) {
                byUid.set(r.uid, {
                    uid: r.uid,
                    name: fullName,
                    aliases: fullName ? [fullName] : [],
                    photoURL: r.photo_url || "",
                    slug: r.slug || "",
                    headline: r.headline || "",
                    jobTitle: r.job_title || "",
                    jobTitles: r.job_title ? [r.job_title] : [],
                    isShortlisted,
                    latestMs: ms,
                });
            } else {
                const cur = byUid.get(r.uid);
                if (isShortlisted) cur.isShortlisted = true;
                if (r.job_title && !cur.jobTitles.includes(r.job_title)) cur.jobTitles.push(r.job_title);
                if (ms > cur.latestMs) {
                    cur.latestMs = ms;
                    cur.jobTitle = r.job_title || cur.jobTitle;
                }
            }
        }

        return NextResponse.json({ employer, applicants: [...byUid.values()] });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}