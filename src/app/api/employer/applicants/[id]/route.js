import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function PATCH(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;
        const body = await req.json();

        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) return NextResponse.json({ error: "Account not found" }, { status: 404 });

        const notePatch = body.notes !== undefined ? JSON.stringify({ notes: body.notes }) : "{}";

        await query(
            `UPDATE job_applications a
       SET status = COALESCE($1, a.status),
           old_data = COALESCE(a.old_data, '{}'::jsonb) || $2::jsonb,
           status_updated_at = NOW()
       FROM jobs j
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE a.job_id = j.id
         AND a.id = $3
         AND (j.posted_by_account_id = $4 OR c.owner_account_id = $4)`,
            [body.status ?? null, notePatch, id, accountId]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function DELETE(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;

        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) return NextResponse.json({ error: "Account not found" }, { status: 404 });

        await query(
            `DELETE FROM job_applications a
       USING jobs j
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE a.job_id = j.id
         AND a.id = $1
         AND (j.posted_by_account_id = $2 OR c.owner_account_id = $2)`,
            [id, accountId]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}