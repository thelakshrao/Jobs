import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function POST(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const body = await req.json();
        const cleanWeb = (body.website || "")
            .trim()
            .toLowerCase()
            .replace(/^https?:\/\//, "")
            .replace(/^www\./, "")
            .replace(/\/+$/, "");

        const accRes = await query(
            `INSERT INTO accounts (firebase_uid, email)
       VALUES ($1, $2)
       ON CONFLICT (firebase_uid) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
            [user.uid, user.email || body.email || ""]
        );
        const accountId = accRes.rows[0].id;

        const existingComp = await query(
            `SELECT id FROM companies WHERE owner_account_id = $1 LIMIT 1`,
            [accountId]
        );

        let companyId;
        if (existingComp.rows[0]) {
            companyId = existingComp.rows[0].id;
            await query(
                `UPDATE companies
         SET name = $1, contact_email = $2, website = $3,
             logo_url = COALESCE(NULLIF($4, ''), logo_url),
             updated_at = NOW()
         WHERE id = $5`,
                [(body.company || "").trim(), (body.email || user.email || "").trim(), cleanWeb, body.logoURL || "", companyId]
            );
        } else {
            const compRes = await query(
                `INSERT INTO companies (owner_account_id, name, contact_email, website, logo_url)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
                [accountId, (body.company || "").trim(), (body.email || user.email || "").trim(), cleanWeb, body.logoURL || ""]
            );
            companyId = compRes.rows[0].id;
        }

        await query(
            `INSERT INTO employers (account_id, first_name, last_name, phone, status)
       VALUES ($1, $2, $3, $4, 'active')
       ON CONFLICT (account_id) DO UPDATE SET
         first_name = COALESCE(NULLIF(EXCLUDED.first_name, ''), employers.first_name),
         last_name = COALESCE(NULLIF(EXCLUDED.last_name, ''), employers.last_name),
         phone = COALESCE(NULLIF(EXCLUDED.phone, ''), employers.phone),
         updated_at = NOW()`,
            [accountId, (body.firstName || "").trim(), (body.lastName || "").trim(), (body.phone || "").trim()]
        );

        return NextResponse.json({ ok: true, companyId }, { status: 201 });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}