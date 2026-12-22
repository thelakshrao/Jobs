import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ messages: [] }, { status: 401 });
        }

        const { searchParams } = new URL(request.url);
        const mine = searchParams.get("mine") === "true";
        const type = searchParams.get("type");

        let sql = `
      SELECT
        h.id,
        h.side AS "role",
        h.kind AS "type",
        h.subject,
        h.message,
        h.rating,
        h.preferred_time AS "preferredTime",
        h.meeting_link AS "meetingLink",
        h.status,
        h.created_at AS "createdAt",
        h.updated_at AS "updatedAt",
        (
          SELECT r.body FROM help_request_replies r
          WHERE r.help_request_id = h.id
          ORDER BY r.created_at DESC LIMIT 1
        ) AS "reply"
      FROM help_requests h
      LEFT JOIN accounts a ON a.id = h.sent_by_account_id
    `;
        const params = [];
        const conditions = [];

        if (mine) {
            params.push(user.uid);
            conditions.push(`a.firebase_uid = $${params.length}`);
        }
        if (type) {
            params.push(type);
            conditions.push(`h.kind = $${params.length}`);
        }
        if (conditions.length > 0) {
            sql += ` WHERE ` + conditions.join(" AND ");
        }
        sql += ` ORDER BY h.created_at DESC LIMIT 200`;

        const result = await query(sql, params);
        return NextResponse.json({ messages: result.rows });
    } catch (err) {
        console.error("help GET error:", err);
        return NextResponse.json({ messages: [] }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const acc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        if (acc.rows.length === 0) {
            return NextResponse.json({ error: "Account not found" }, { status: 404 });
        }

        const { type, subject, message, role, extra = {} } = await request.json();
        const id = crypto.randomUUID();

        await query(
            `INSERT INTO help_requests
         (id, side, kind, sent_by_account_id, subject, message, rating, status, old_data, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'open', $8::jsonb, NOW(), NOW())`,
            [
                id,
                role || "applicant",
                type || "query",
                acc.rows[0].id,
                subject || "",
                message || "",
                extra.rating ?? null,
                JSON.stringify(extra),
            ]
        );

        return NextResponse.json({ ok: true, id });
    } catch (err) {
        console.error("help POST error:", err);
        return NextResponse.json({ error: "Could not submit help message" }, { status: 500 });
    }
}