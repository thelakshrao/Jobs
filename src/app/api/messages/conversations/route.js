import { NextResponse } from "next/server";
import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ conversations: [] }, { status: 401 });
        }

        const acc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        if (acc.rows.length === 0) {
            return NextResponse.json({ conversations: [] });
        }
        const accountId = acc.rows[0].id;

        const { searchParams } = new URL(request.url);
        const scope = searchParams.get("scope");

        const sql =
            scope === "employer"
                ? `
          SELECT
            c.id,
            c.applicant_id AS "applicantId",
            c.employer_id AS "employerId",
            c.company_id AS "companyId",
            c.last_message AS "lastMessage",
            c.last_message_at AS "lastMessageAt",
            c.unread_employer AS "unread",
            c.created_at AS "createdAt",
            COALESCE(ap.full_name, TRIM(ap.first_name || ' ' || ap.last_name), 'Applicant') AS "otherName",
            COALESCE(ap.photo_url, '') AS "otherPhotoURL",
            'inbox' AS "folder"
          FROM chats c
          LEFT JOIN applicants ap ON ap.account_id = c.applicant_id
          WHERE c.employer_id = $1
          ORDER BY c.last_message_at DESC NULLS LAST
          LIMIT 100
        `
                : `
          SELECT
            c.id,
            c.applicant_id AS "applicantId",
            c.employer_id AS "employerId",
            c.company_id AS "companyId",
            c.last_message AS "lastMessage",
            c.last_message_at AS "lastMessageAt",
            c.unread_applicant AS "unread",
            c.created_at AS "createdAt",
            COALESCE(TRIM(e.first_name || ' ' || e.last_name), 'Employer') AS "otherName",
            '' AS "otherPhotoURL",
            'inbox' AS "folder"
          FROM chats c
          LEFT JOIN employers e ON e.account_id = c.employer_id
          WHERE c.applicant_id = $1
          ORDER BY c.last_message_at DESC NULLS LAST
          LIMIT 100
        `;

        const result = await query(sql, [accountId]);
        const conversations = result.rows.map((r) => ({
            ...r,
            participants: [r.applicantId, r.employerId].filter(Boolean),
            unreadCount: { [user.uid]: r.unread || 0 },
        }));

        return NextResponse.json({ conversations });
    } catch (err) {
        console.error("conversations GET error:", err);
        return NextResponse.json({ conversations: [] }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { myRole, otherUid, companyId } = await request.json();

        const myAcc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const otherAcc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 OR id::text = $1 LIMIT 1`,
            [otherUid]
        );

        if (myAcc.rows.length === 0 || otherAcc.rows.length === 0) {
            return NextResponse.json({ error: "Account not found" }, { status: 404 });
        }

        const applicantId = myRole === "employer" ? otherAcc.rows[0].id : myAcc.rows[0].id;
        const employerId = myRole === "employer" ? myAcc.rows[0].id : otherAcc.rows[0].id;

        const existing = await query(
            `SELECT id FROM chats WHERE applicant_id = $1 AND employer_id = $2 LIMIT 1`,
            [applicantId, employerId]
        );
        if (existing.rows.length > 0) {
            return NextResponse.json({ id: existing.rows[0].id });
        }

        const id = crypto.randomUUID();
        await query(
            `INSERT INTO chats
         (id, applicant_id, employer_id, company_id, last_message, unread_applicant, unread_employer, created_at, last_message_at)
       VALUES ($1, $2, $3, $4, '', 0, 0, NOW(), NOW())`,
            [id, applicantId, employerId, companyId || null]
        );

        return NextResponse.json({ id });
    } catch (err) {
        console.error("conversations POST error:", err);
        return NextResponse.json({ error: "Could not create conversation" }, { status: 500 });
    }
}