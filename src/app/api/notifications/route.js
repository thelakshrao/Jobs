import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ notifications: [] }, { status: 401 });
        }

        const acc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        if (acc.rows.length === 0) {
            return NextResponse.json({ notifications: [] });
        }

        const result = await query(
            `SELECT
         id,
         recipient_account_id AS "recipientAccountId",
         recipient_side AS "recipientSide",
         type,
         title,
         body,
         link,
         is_read AS "read",
         created_at AS "createdAt"
       FROM notifications
       WHERE recipient_account_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
            [acc.rows[0].id]
        );

        return NextResponse.json({ notifications: result.rows });
    } catch (err) {
        console.error("notifications GET error:", err);
        return NextResponse.json({ notifications: [] }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { recipientUid, recipientSide, type, title, body, link } = await request.json();
        if (!recipientUid || !title) {
            return NextResponse.json({ error: "Missing recipientUid or title" }, { status: 400 });
        }

        const rec = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 OR id::text = $1 LIMIT 1`,
            [recipientUid]
        );
        if (rec.rows.length === 0) {
            return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
        }

        const id = crypto.randomUUID();
        await query(
            `INSERT INTO notifications
         (id, recipient_account_id, recipient_side, type, title, body, link, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false, NOW())`,
            [id, rec.rows[0].id, recipientSide || "applicant", type || "info", title, body || "", link || ""]
        );

        return NextResponse.json({ ok: true, id });
    } catch (err) {
        console.error("notifications POST error:", err);
        return NextResponse.json({ error: "Could not create notification" }, { status: 500 });
    }
}

export async function PATCH(request) {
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
            return NextResponse.json({ ok: true });
        }

        const { id, all } = await request.json();
        if (all) {
            await query(
                `UPDATE notifications SET is_read = true, read_at = NOW()
         WHERE recipient_account_id = $1 AND is_read = false`,
                [acc.rows[0].id]
            );
        } else if (id) {
            await query(
                `UPDATE notifications SET is_read = true, read_at = NOW()
         WHERE id = $1 AND recipient_account_id = $2`,
                [id, acc.rows[0].id]
            );
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("notifications PATCH error:", err);
        return NextResponse.json({ error: "Could not update notification" }, { status: 500 });
    }
}