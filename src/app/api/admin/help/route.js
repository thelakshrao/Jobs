import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

async function requireActiveAdmin(user) {
    const res = await query(
        `SELECT a.status, a.account_id FROM admin_team a INNER JOIN accounts acc ON acc.id = a.account_id WHERE acc.firebase_uid = $1 LIMIT 1`,
        [user.uid]
    );
    const row = res.rows[0];
    return row?.status === "active" ? row : null;
}

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const type = new URL(req.url).searchParams.get("type");
        const params = [];
        let where = "";
        if (type) {
            params.push(type);
            where = `WHERE h.kind = $1`;
        }
        const res = await query(
            `SELECT h.id, h.side AS role, h.kind AS type, h.subject, h.message, h.rating,
                    h.preferred_time AS "preferredSlot", h.meeting_link AS "meetLink",
                    h.status, h.old_data, h.created_at AS "createdAt", h.updated_at AS "updatedAt",
                    a.email,
                    (SELECT r.body FROM help_request_replies r WHERE r.help_request_id = h.id ORDER BY r.created_at DESC LIMIT 1) AS reply
             FROM help_requests h
             LEFT JOIN accounts a ON a.id = h.sent_by_account_id
             ${where}
             ORDER BY h.created_at DESC
             LIMIT 200`,
            params
        );

        const messages = res.rows.map((r) => {
            const old = r.old_data || {};
            return {
                ...old,
                ...r,
                name: old.name || old.displayName || r.email?.split("@")[0] || "User",
                email: r.email || old.email || "",
                status: r.status || "open",
            };
        });

        return NextResponse.json({ messages });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const admin = await requireActiveAdmin(user);
    if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    try {
        const { id, reply, status, meetLink, scheduledSlot } = await req.json();
        if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

        await query(
            `UPDATE help_requests
             SET status = COALESCE($1, status),
                 meeting_link = COALESCE($2, meeting_link),
                 preferred_time = COALESCE($3, preferred_time),
                 updated_at = NOW()
             WHERE id = $4`,
            [status ?? null, meetLink ?? null, scheduledSlot ?? null, id]
        );

        if (reply && reply.trim()) {
            await query(
                `INSERT INTO help_request_replies (id, help_request_id, sent_by_account_id, body, created_at)
                 VALUES ($1, $2, $3, $4, NOW())`,
                [crypto.randomUUID(), id, admin.account_id, reply.trim()]
            );
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}