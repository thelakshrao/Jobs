import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function PATCH(request, { params }) {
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
        const accountId = acc.rows[0].id;

        const { id } = await params;
        const { markRead } = await request.json();

        if (markRead) {
            await query(
                `UPDATE chats SET unread_applicant = 0 WHERE id = $1 AND applicant_id = $2`,
                [id, accountId]
            );
            await query(
                `UPDATE chats SET unread_employer = 0 WHERE id = $1 AND employer_id = $2`,
                [id, accountId]
            );
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("conversation PATCH error:", err);
        return NextResponse.json({ error: "Could not update conversation" }, { status: 500 });
    }
}

export async function DELETE(request, { params }) {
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

        const { id } = await params;
        await query(`DELETE FROM chat_messages WHERE chat_id = $1`, [id]);
        await query(
            `DELETE FROM chats WHERE id = $1 AND (applicant_id = $2 OR employer_id = $2)`,
            [id, acc.rows[0].id]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("conversation DELETE error:", err);
        return NextResponse.json({ error: "Could not delete conversation" }, { status: 500 });
    }
}