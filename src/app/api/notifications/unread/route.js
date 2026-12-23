import { NextResponse } from "next/server";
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
        const accountId = acc.rows[0].id;

        const chatRes = await query(
            `SELECT
                c.id AS "convId",
                c.last_message AS "lastMessage",
                c.last_message_at AS "lastMessageAt",
                COALESCE(c.unread_applicant, 0) AS "unread",
                COALESCE(NULLIF(TRIM(comp.name), ''), '') AS "company",
                COALESCE(NULLIF(TRIM(e.first_name), ''), '') AS "senderFirstName",
                COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), 'Employer') AS "senderName"
            FROM chats c
            LEFT JOIN companies comp ON comp.id = c.company_id
            LEFT JOIN employers e ON e.account_id = c.employer_id
            WHERE c.applicant_id = $1
            ORDER BY c.last_message_at DESC NULLS LAST
            LIMIT 20`,
            [accountId]
        );

        const notifRes = await query(
            `SELECT
                id,
                type,
                title,
                body,
                link,
                is_read AS "read",
                created_at AS "createdAt"
            FROM notifications
            WHERE recipient_account_id = $1
              AND type <> 'message'
            ORDER BY created_at DESC
            LIMIT 20`,
            [accountId]
        );

        const chatNotifs = chatRes.rows.map((r) => ({
            id: `chat-${r.convId}`,
            convId: r.convId,
            type: "message",
            company: r.company,
            senderFirstName: r.senderFirstName,
            senderName: r.senderName,
            title: r.company && r.senderFirstName
                ? `${r.company} (${r.senderFirstName})`
                : r.company || r.senderName || "Employer",
            body: r.lastMessage || "",
            unread: Number(r.unread) || 0,
            read: Number(r.unread) === 0,
            link: `/dashboard/messages?conv=${r.convId}`,
            createdAt: r.lastMessageAt,
        }));

        return NextResponse.json({
            notifications: [...chatNotifs, ...notifRes.rows],
        });
    } catch (err) {
        console.error("notifications unread GET error:", err);
        return NextResponse.json({ notifications: [] }, { status: 500 });
    }
}