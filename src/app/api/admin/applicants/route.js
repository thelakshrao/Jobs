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
        const [appRes, appsRes] = await Promise.all([
            query(`
                SELECT ap.account_id, ap.full_name, ap.first_name, ap.last_name, ap.headline,
                       ap.city, ap.state, ap.country, ap.location, ap.slug, ap.old_data, ap.created_at,
                       a.email, a.firebase_uid
                FROM applicants ap
                LEFT JOIN accounts a ON a.id = ap.account_id
                ORDER BY ap.created_at DESC NULLS LAST
            `),
            query(`
                SELECT ja.id, ja.job_id, ja.applicant_id, ja.status, ja.applied_at, ja.old_data,
                       j.title AS job_title, j.old_data->>'companyName' AS company_name
                FROM job_applications ja
                LEFT JOIN jobs j ON j.id = ja.job_id
                ORDER BY ja.applied_at DESC NULLS LAST
            `),
        ]);

        const applicants = appRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                ...old,
                id: r.account_id,
                uid: r.account_id,
                name: r.full_name || old.name || [r.first_name, r.last_name].filter(Boolean).join(" ") || "Unnamed",
                firstName: r.first_name || old.firstName || "",
                lastName: r.last_name || old.lastName || "",
                email: r.email || old.email || "",
                title: r.headline || old.title || "",
                city: r.city || old.city || "",
                state: r.state || old.state || "",
                country: r.country || old.country || "",
                location: r.location || old.location || "",
                username: r.slug || old.username || "",
                blocked: Boolean(old.blocked),
                about: old.about || {},
                createdAt: r.created_at || old.createdAt || null,
            };
        });

        const applications = appsRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                id: r.id,
                applicantId: r.applicant_id,
                applicantUid: r.applicant_id,
                jobId: r.job_id,
                jobTitle: r.job_title || old.jobTitle || "Untitled role",
                companyName: r.company_name || old.companyName || "—",
                status: r.status || old.status || "Applied",
                appliedAt: r.applied_at || old.appliedAt || null,
            };
        });

        return NextResponse.json({ applicants, applications });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const { ids, blocked } = await req.json();
        if (!Array.isArray(ids) || !ids.length) return NextResponse.json({ error: "Missing ids" }, { status: 400 });

        await query(
            `UPDATE applicants
             SET old_data = COALESCE(old_data, '{}'::jsonb) || $1::jsonb,
                 updated_at = NOW()
             WHERE account_id = ANY($2::uuid[])`,
            [JSON.stringify({ blocked: Boolean(blocked) }), ids]
        );
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}