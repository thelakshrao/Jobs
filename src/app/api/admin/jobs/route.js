import { query } from "@/lib/azureDb";
import { adminAuth } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

async function requireActiveAdmin(req) {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };

    let decoded;
    try {
        decoded = await adminAuth.verifyIdToken(token);
    } catch {
        return { error: Response.json({ error: "unauthorized" }, { status: 401 }) };
    }

    const { rows } = await query(
        `SELECT a.id AS account_id, a.email, t.display_name, t.status
     FROM accounts a
     JOIN admin_team t ON t.account_id = a.id
     WHERE a.firebase_uid = $1
     LIMIT 1`,
        [decoded.uid]
    );

    if (!rows[0] || rows[0].status !== "active") {
        return { error: Response.json({ error: "forbidden" }, { status: 403 }) };
    }
    return { admin: rows[0], uid: decoded.uid };
}

function mapJobRow(r) {
    const old = r.old_data || {};
    return {
        id: r.id,
        ...old,
        title: r.title || old.title || "",
        companyName: r.company_name || old.companyName || "Jobs Abroad",
        status: r.status || old.status || "Draft",
        postingMode: old.postingMode || "own",
        applicants: Number(r.applicants_count ?? old.applicants ?? 0),
        postedByAdmin: true,
        postedByAdminUid: old.postedByAdminUid || "",
        postedByAdminName: old.postedByAdminName || r.staff_name || "",
        applicationDeadline: old.applicationDeadline || "",
        createdAt: r.created_at,
        updatedAt: r.updated_at,
    };
}

export async function GET(req) {
    const { error } = await requireActiveAdmin(req);
    if (error) return error;

    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get("id");

    if (jobId) {
        const { rows } = await query(
            `SELECT j.*,
              (SELECT COUNT(*)::int FROM job_applications ja WHERE ja.job_id = j.id) AS applicants_count
       FROM jobs j
       WHERE j.id = $1::uuid
       LIMIT 1`,
            [jobId]
        );
        if (!rows[0]) return Response.json({ error: "not_found" }, { status: 404 });
        return Response.json({ job: mapJobRow(rows[0]) });
    }

    const [jobsRes, staffRes] = await Promise.all([
        query(
            `SELECT j.*,
              (SELECT COUNT(*)::int FROM job_applications ja WHERE ja.job_id = j.id) AS applicants_count
       FROM jobs j
       WHERE COALESCE((j.old_data->>'postedByAdmin')::boolean, false) = true
       ORDER BY j.created_at DESC`
        ),
        query(
            `SELECT a.firebase_uid, t.display_name, a.email
       FROM admin_team t
       JOIN accounts a ON a.id = t.account_id`
        ),
    ]);

    const today = new Date().toISOString().split("T")[0];
    const expiredIds = jobsRes.rows
        .filter((r) => r.status === "Open" && r.old_data?.applicationDeadline && r.old_data.applicationDeadline < today)
        .map((r) => r.id);

    if (expiredIds.length > 0) {
        await query(
            `UPDATE jobs SET status = 'Closed', updated_at = NOW() WHERE id = ANY($1::uuid[])`,
            [expiredIds]
        );
    }

    const staffMap = {};
    for (const s of staffRes.rows) {
        const parts = (s.display_name || "").trim().split(/\s+/);
        staffMap[s.firebase_uid] = {
            firstName: parts[0] || "",
            lastName: parts.slice(1).join(" ") || "",
            email: s.email || "",
        };
    }

    const jobs = jobsRes.rows.map((r) => {
        const mapped = mapJobRow(r);
        if (expiredIds.includes(r.id)) mapped.status = "Closed";
        return mapped;
    });

    return Response.json({ jobs, staffMap });
}

export async function POST(req) {
    const { error, admin, uid } = await requireActiveAdmin(req);
    if (error) return error;

    const body = await req.json().catch(() => null);
    if (!body) return Response.json({ error: "invalid" }, { status: 400 });

    const oldData = {
        ...body,
        postedByAdmin: true,
        postedByAdminUid: body.postedByAdminUid || uid,
        postedByAdminName: body.postedByAdminName || admin.display_name || "",
    };

    const { rows } = await query(
        `INSERT INTO jobs (title, status, old_data, created_at, updated_at)
     VALUES ($1, $2, $3::jsonb, NOW(), NOW())
     RETURNING id`,
        [String(body.title || "Untitled").trim(), String(body.status || "Draft"), JSON.stringify(oldData)]
    );

    return Response.json({ id: rows[0].id }, { status: 201 });
}

export async function PATCH(req) {
    const { error } = await requireActiveAdmin(req);
    if (error) return error;

    const body = await req.json().catch(() => null);
    if (!body) return Response.json({ error: "invalid" }, { status: 400 });

    // Bulk status update from adminjobs/page.js
    if (Array.isArray(body.ids) && body.status) {
        await query(
            `UPDATE jobs
       SET status = $2,
           old_data = COALESCE(old_data, '{}'::jsonb) || jsonb_build_object('status', $2::text),
           updated_at = NOW()
       WHERE id = ANY($1::uuid[])`,
            [body.ids, String(body.status)]
        );
        return Response.json({ ok: true });
    }

    // Single job edit / draft update from admincreatejob/page.js
    if (!body.id) return Response.json({ error: "missing_id" }, { status: 400 });

    const { id, ...rest } = body;
    await query(
        `UPDATE jobs
     SET title = COALESCE($2, title),
         status = COALESCE($3, status),
         old_data = COALESCE(old_data, '{}'::jsonb) || $4::jsonb,
         updated_at = NOW()
     WHERE id = $1::uuid`,
        [id, rest.title || null, rest.status || null, JSON.stringify({ ...rest, postedByAdmin: true })]
    );

    return Response.json({ ok: true, id });
}

export async function DELETE(req) {
    const { error } = await requireActiveAdmin(req);
    if (error) return error;

    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : body.id ? [body.id] : [];
    if (!ids.length) return Response.json({ error: "missing_id" }, { status: 400 });

    await query(`DELETE FROM jobs WHERE id = ANY($1::uuid[])`, [ids]);
    return Response.json({ ok: true });
}