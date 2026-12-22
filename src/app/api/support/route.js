import { query } from "@/lib/azureDb";
import { adminAuth } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

const ALLOWED_KINDS = new Set(["query", "feedback", "google_meet"]);

function parsePreferredTimestamp(dateStr, timeLabel) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return null;
    const match = String(timeLabel || "").match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*EST$/i);
    if (!match) {
        const fallback = new Date(`${dateStr}T16:00:00Z`);
        return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
    }
    let hour = Number(match[1]) % 12;
    const minute = match[2];
    if (match[3].toUpperCase() === "PM") hour += 12;
    const hh = String(hour).padStart(2, "0");
    // EST is UTC-5
    const dt = new Date(`${dateStr}T${hh}:${minute}:00-05:00`);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

export async function POST(req) {
    const body = await req.json().catch(() => null);
    if (!body || !ALLOWED_KINDS.has(body.type)) {
        return Response.json(
            { error: "invalid_type", message: "Unsupported support request type." },
            { status: 400 }
        );
    }

    let verifiedUid = null;
    let verifiedEmail = "";
    const authHeader = req.headers.get("authorization") || "";
    if (authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        if (token) {
            try {
                const decoded = await adminAuth.verifyIdToken(token);
                verifiedUid = decoded.uid;
                verifiedEmail = (decoded.email || "").trim().toLowerCase();
            } catch {
                // Allow guest support submissions
            }
        }
    }

    let sentByAccountId = null;
    if (verifiedUid) {
        const acc = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [verifiedUid]
        );
        sentByAccountId = acc.rows[0]?.id || null;
    }

    const side = String(body.role || "applicant").trim().slice(0, 40) || "applicant";
    const email = String(body.email || verifiedEmail || "").trim().slice(0, 255);
    const name = String(body.name || "").trim().slice(0, 120);

    if (body.type === "query") {
        const message = String(body.message || "").trim();
        if (!message) {
            return Response.json(
                { error: "invalid", message: "Please enter your query message." },
                { status: 400 }
            );
        }
        const subject = String(body.subject || "General Support Query").trim().slice(0, 200);

        const { rows } = await query(
            `INSERT INTO help_requests (
         side, kind, sent_by_account_id, subject, message, status, old_data, created_at, updated_at
       )
       VALUES ($1, 'query', $2, $3, $4, 'open', $5::jsonb, NOW(), NOW())
       RETURNING id, created_at`,
            [side, sentByAccountId, subject, message, JSON.stringify({ email, firebaseUid: verifiedUid })]
        );
        return Response.json({ ok: true, id: rows[0].id, createdAt: rows[0].created_at }, { status: 201 });
    }

    if (body.type === "feedback") {
        const rating = Number(body.rating);
        const message = String(body.message || "").trim();
        if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !message) {
            return Response.json(
                { error: "invalid", message: "Please select a rating (1-5) and enter feedback." },
                { status: 400 }
            );
        }

        const { rows } = await query(
            `INSERT INTO help_requests (
         side, kind, sent_by_account_id, message, rating, status, old_data, created_at, updated_at
       )
       VALUES ($1, 'feedback', $2, $3, $4, 'submitted', $5::jsonb, NOW(), NOW())
       RETURNING id, created_at`,
            [side, sentByAccountId, message, rating, JSON.stringify({ email, firebaseUid: verifiedUid })]
        );
        return Response.json({ ok: true, id: rows[0].id, createdAt: rows[0].created_at }, { status: 201 });
    }

    // google_meet
    const preferredDate = String(body.preferredDate || "").trim();
    const preferredTime = String(body.preferredTime || "11:00 AM EST").trim().slice(0, 60);
    const preferredTs = parsePreferredTimestamp(preferredDate, preferredTime);
    if (!email || !preferredTs) {
        return Response.json(
            { error: "invalid", message: "Please provide a valid email and preferred date." },
            { status: 400 }
        );
    }
    const topic = String(body.topic || "1-on-1 Support Call").trim().slice(0, 300);

    const { rows } = await query(
        `INSERT INTO help_requests (
       side, kind, sent_by_account_id, subject, preferred_time, status, old_data, created_at, updated_at
     )
     VALUES ($1, 'google_meet', $2, $3, $4::timestamptz, 'pending', $5::jsonb, NOW(), NOW())
     RETURNING id, created_at`,
        [
            side,
            sentByAccountId,
            topic,
            preferredTs,
            JSON.stringify({ name: name || "User", email, preferredDate, preferredTime, firebaseUid: verifiedUid }),
        ]
    );
    return Response.json({ ok: true, id: rows[0].id, createdAt: rows[0].created_at }, { status: 201 });
}
