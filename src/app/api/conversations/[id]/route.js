import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function DELETE(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;
        await query(`DELETE FROM chat_messages WHERE chat_id = $1`, [id]);
        await query(`DELETE FROM chats WHERE id = $1`, [id]);
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}