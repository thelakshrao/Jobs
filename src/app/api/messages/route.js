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
        const conversationId = searchParams.get("conversationId");
        if (!conversationId) {
            return NextResponse.json({ messages: [] }, { status: 400 });
        }

        const result = await query(
            `SELECT
         m.id,
         m.chat_id AS "conversationId",
         a.firebase_uid AS "senderId",
         m.body AS "text",
         m.is_read AS "read",
         m.created_at AS "createdAt"
       FROM chat_messages m
       LEFT JOIN accounts a ON a.id = m.sender_account_id
       WHERE m.chat_id = $1
       ORDER BY m.created_at ASC`,
            [conversationId]
        );

        return NextResponse.json({ messages: result.rows });
    } catch (err) {
        console.error("messages GET error:", err);
        return NextResponse.json({ messages: [] }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { conversationId, text } = await request.json();
        if (!conversationId || !text?.trim()) {
            return NextResponse.json({ error: "Missing conversationId or text" }, { status: 400 });
        }

        const acc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        if (acc.rows.length === 0) {
            return NextResponse.json({ error: "Account not found" }, { status: 404 });
        }
        const accountId = acc.rows[0].id;

        const chatRes = await query(
            `SELECT applicant_id, employer_id FROM chats WHERE id = $1 LIMIT 1`,
            [conversationId]
        );
        if (chatRes.rows.length === 0) {
            return NextResponse.json({ error: "Chat not found" }, { status: 404 });
        }
        const isApplicant = chatRes.rows[0].applicant_id === accountId;
        const senderSide = isApplicant ? "applicant" : "employer";

        const id = crypto.randomUUID();
        await query(
            `INSERT INTO chat_messages
         (id, chat_id, sender_account_id, sender_side, body, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, false, NOW())`,
            [id, conversationId, accountId, senderSide, text.trim()]
        );

        await query(
            isApplicant
                ? `UPDATE chats SET last_message = $1, last_message_at = NOW(), unread_employer = COALESCE(unread_employer, 0) + 1 WHERE id = $2`
                : `UPDATE chats SET last_message = $1, last_message_at = NOW(), unread_applicant = COALESCE(unread_applicant, 0) + 1 WHERE id = $2`,
            [text.trim(), conversationId]
        );

        return NextResponse.json({ ok: true, id });
    } catch (err) {
        console.error("messages POST error:", err);
        return NextResponse.json({ error: "Could not send message" }, { status: 500 });
    }
}