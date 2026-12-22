import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) {
            return NextResponse.json({ exists: false, employer: null, applicant: null });
        }

        const empRes = await query(
            `SELECT e.*,
              c.id AS company_id,
              c.name AS company,
              c.contact_email AS company_email,
              c.website,
              c.logo_url
       FROM employers e
       LEFT JOIN companies c ON c.owner_account_id = e.account_id
       WHERE e.account_id = $1
       LIMIT 1`,
            [accountId]
        );

        const applicantRes = await query(
            `SELECT * FROM applicants WHERE account_id = $1 LIMIT 1`,
            [accountId]
        ).catch(() => ({ rows: [] }));

        const row = empRes.rows[0] || null;
        const employer = row
            ? {
                ...row,
                firstName: row.first_name,
                lastName: row.last_name,
                email: row.company_email || user.email || "",
                logoURL: row.logo_url || "",
                companyId: row.company_id || accountId,
                linkedin: row.linkedin_url || "",
                github: row.github_url || "",
                dataConsent: row.has_given_data_consent ?? true,
            }
            : null;

        return NextResponse.json({
            exists: !!employer,
            employer,
            applicant: applicantRes.rows[0] || null,
        });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const body = await req.json();
        const { scope, ...patch } = body || {};

        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) return NextResponse.json({ error: "Account not found" }, { status: 404 });

        if (scope === "company") {
            await query(
                `UPDATE companies
         SET name = $1,
             contact_email = $2,
             website = $3,
             logo_url = $4,
             updated_at = NOW()
         WHERE owner_account_id = $5`,
                [patch.company || "", patch.email || "", patch.website || "", patch.logoURL || "", accountId]
            );
        } else if (scope === "settings") {
            await query(
                `UPDATE employers
         SET has_given_data_consent = $1,
             old_data = COALESCE(old_data, '{}'::jsonb) || $2::jsonb,
             updated_at = NOW()
         WHERE account_id = $3`,
                [
                    Boolean(patch.dataConsent),
                    JSON.stringify({
                        emailAlerts: Boolean(patch.emailAlerts),
                        instantMessages: Boolean(patch.instantMessages),
                    }),
                    accountId,
                ]
            );
        } else {
            await query(
                `UPDATE employers
         SET first_name = $1,
             last_name = $2,
             phone = $3,
             bio = $4,
             linkedin_url = $5,
             github_url = $6,
             old_data = COALESCE(old_data, '{}'::jsonb) || $7::jsonb,
             updated_at = NOW()
         WHERE account_id = $8`,
                [
                    patch.firstName || "",
                    patch.lastName || "",
                    patch.phone || "",
                    patch.bio || "",
                    patch.linkedin || "",
                    patch.github || "",
                    JSON.stringify({
                        personalEmail: patch.personalEmail || "",
                        photoURL: patch.photoURL || "",
                        location: patch.location || "",
                    }),
                    accountId,
                ]
            );
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}