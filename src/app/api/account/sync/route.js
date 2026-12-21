import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { ensureSlug } from "@/lib/slugServer";

// Called after signup and login. Keeps the accounts row up to date and,
// for job seekers, makes sure an applicants row and slug exist.
export async function POST(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const body = await req.json().catch(() => ({}));
        const email = user.email || null;
        const fullName = String(body.name || user.name || "").trim();
        const phone = body.phone ? String(body.phone) : user.phone_number || null;
        const login = !!body.login;
        let isNew = false;
        let accountId;
        const found = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (found.rows.length) {
            accountId = found.rows[0].id;
            isNew = true;
            await query(
                `update accounts
            set email = coalesce($2, email),
                phone = coalesce($3, phone),
                last_login_at = case when $4::boolean then now() else last_login_at end
          where id = $1`,
                [accountId, email, phone, login],
            );
        } else {
            const ins = await query(
                `insert into accounts (id, firebase_uid, email, phone, created_at, last_login_at)
         values (gen_random_uuid(), $1, $2, $3, now(), case when $4::boolean then now() end)
         returning id`,
                [user.uid, email, phone, login],
            );
            accountId = ins.rows[0].id;
        }

        let slug = null;
        if (body.createApplicant && isNew) {
            const chk = await query(
                `select exists(select 1 from applicants where account_id = $1) as has_applicant,
                (exists(select 1 from employers where account_id = $1)
                 or exists(select 1 from admin_team where account_id = $1)) as has_other_role`,
                [accountId],
            );
            const { has_applicant, has_other_role } = chk.rows[0];
            if (!has_applicant && !has_other_role) {
                await query(
                    `insert into applicants (account_id, full_name, created_at, updated_at)
           values ($1, $2, now(), now())`,
                    [accountId, fullName || null],
                );
            }
            slug = await ensureSlug(accountId, email);
        }

        return NextResponse.json({ ok: true, slug });
    } catch (err) {
        console.error("account/sync error:", err);
        return NextResponse.json({ error: "Could not save account" }, { status: 500 });
    }
}