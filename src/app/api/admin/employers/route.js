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
        const [empRes, jobsRes] = await Promise.all([
            query(`
                SELECT e.account_id, e.first_name, e.last_name, e.phone, e.status, e.is_banned, e.old_data, e.created_at,
                       a.email, a.firebase_uid
                FROM employers e
                LEFT JOIN accounts a ON a.id = e.account_id
                ORDER BY e.created_at DESC NULLS LAST
            `),
            query(`
                SELECT j.id, j.posted_by_account_id, j.title, j.status, j.created_at, j.old_data,
                       (SELECT COUNT(*)::int FROM job_applications ja WHERE ja.job_id = j.id) AS applicants_count
                FROM jobs j
            `),
        ]);

        const employers = empRes.rows.map((r) => {
            const old = r.old_data || {};
            return {
                ...old,
                id: r.account_id,
                uid: r.firebase_uid || r.account_id,
                company: old.company || old.companyName || [r.first_name, r.last_name].filter(Boolean).join(" ") || "Untitled",
                email: r.email || old.email || "",
                website: old.website || "",
                description: old.description || old.bio || "",
                verified: Boolean(old.verified ?? (r.status === "verified" || r.status === "active")),
                banned: Boolean(r.is_banned ?? old.banned ?? false),
                createdAt: r.created_at || old.createdAt || null,
            };
        });

        const jobs = jobsRes.rows.map((j) => {
            const old = j.old_data || {};
            return {
                id: j.id,
                employerUid: j.posted_by_account_id || old.employerUid || "",
                employerId: j.posted_by_account_id || "",
                title: j.title || old.title || "Untitled",
                status: j.status || old.status || "Open",
                applicants: Number(j.applicants_count ?? old.applicants ?? 0),
                createdAt: j.created_at || old.createdAt || null,
            };
        });

        return NextResponse.json({ employers, jobs });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const { ids, verified, banned } = await req.json();
        if (!Array.isArray(ids) || !ids.length) return NextResponse.json({ error: "Missing ids" }, { status: 400 });

        const patch = {};
        if (verified !== undefined) patch.verified = Boolean(verified);
        if (banned !== undefined) patch.banned = Boolean(banned);

        await query(
            `UPDATE employers
             SET is_banned = COALESCE($1, is_banned),
                 status = CASE WHEN $2::boolean IS TRUE THEN 'verified' ELSE status END,
                 old_data = COALESCE(old_data, '{}'::jsonb) || $3::jsonb,
                 updated_at = NOW()
             WHERE account_id = ANY($4::uuid[])`,
            [banned ?? null, verified ?? null, JSON.stringify(patch), ids]
        );
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function DELETE(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const { ids } = await req.json();
        if (!Array.isArray(ids) || !ids.length) return NextResponse.json({ error: "Missing ids" }, { status: 400 });
        await query(`DELETE FROM employers WHERE account_id = ANY($1::uuid[])`, [ids]);
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}