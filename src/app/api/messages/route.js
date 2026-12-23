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
         m.sender_side AS "senderSide",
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

        const { conversationId, text, senderSide: requestedSide } = await request.json();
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

        const chat = chatRes.rows[0];
        let senderSide = requestedSide;
        if (senderSide !== "applicant" && senderSide !== "employer") {
            senderSide = chat.applicant_id === accountId ? "applicant" : "employer";
        }
        const isApplicant = senderSide === "applicant";

        const id = crypto.randomUUID();
        const inserted = await query(
            `INSERT INTO chat_messages
         (id, chat_id, sender_account_id, sender_side, body, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, false, NOW())
       RETURNING id, chat_id AS "conversationId", sender_side AS "senderSide", body AS "text", is_read AS "read", created_at AS "createdAt"`,
            [id, conversationId, accountId, senderSide, text.trim()]
        );

        await query(
            isApplicant
                ? `UPDATE chats SET last_message = $1, last_message_at = NOW(), unread_employer = COALESCE(unread_employer, 0) + 1 WHERE id = $2`
                : `UPDATE chats SET last_message = $1, last_message_at = NOW(), unread_applicant = COALESCE(unread_applicant, 0) + 1 WHERE id = $2`,
            [text.trim(), conversationId]
        );

        return NextResponse.json({
            ok: true,
            id,
            message: {
                ...inserted.rows[0],
                senderId: user.uid,
            },
        });
    } catch (err) {
        console.error("messages POST error:", err);
        return NextResponse.json({ error: "Could not send message" }, { status: 500 });
    }
}

export async function PATCH(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { conversationId, readerSide } = await request.json();
        if (!conversationId || !readerSide) {
            return NextResponse.json({ error: "Missing conversationId or readerSide" }, { status: 400 });
        }

        const otherSide = readerSide === "employer" ? "applicant" : "employer";

        await query(
            `UPDATE chat_messages
       SET is_read = true
       WHERE chat_id = $1 AND sender_side = $2 AND is_read = false`,
            [conversationId, otherSide]
        );

        await query(
            readerSide === "employer"
                ? `UPDATE chats SET unread_employer = 0 WHERE id = $1`
                : `UPDATE chats SET unread_applicant = 0 WHERE id = $1`,
            [conversationId]
        );

        await query(
            readerSide === "employer"
                ? `UPDATE chats SET unread_employer = 0 WHERE id = $1`
                : `UPDATE chats SET unread_applicant = 0 WHERE id = $1`,
            [conversationId]
        );

        await query(
            `UPDATE notifications
             SET is_read = true
             WHERE is_read = false
               AND type = 'message'
               AND link LIKE $1`,
            [`%${conversationId}%`]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("messages PATCH error:", err);
        return NextResponse.json({ error: "Could not mark as read" }, { status: 500 });
    }
}