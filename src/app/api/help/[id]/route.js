import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function PATCH(request, { params }) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const { status, reply } = await request.json();

        if (typeof status === "string") {
            await query(
                `UPDATE help_requests SET status = $1, updated_at = NOW() WHERE id = $2`,
                [status, id]
            );
        }

        if (typeof reply === "string" && reply.trim()) {
            const acc = await query(
                `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
                [user.uid]
            );
            if (acc.rows.length > 0) {
                await query(
                    `INSERT INTO help_request_replies
             (id, help_request_id, written_by_account_id, written_by_side, body, created_at)
           VALUES ($1, $2, $3, 'admin', $4, NOW())`,
                    [crypto.randomUUID(), id, acc.rows[0].id, reply.trim()]
                );
            }
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("help PATCH error:", err);
        return NextResponse.json({ error: "Could not update help message" }, { status: 500 });
    }
}