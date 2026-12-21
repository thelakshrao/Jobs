import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

// Use in admin-only API routes. Returns { user, accountId, name } for staff, or null.
export async function requireAdmin(req) {
    const user = await requireUser(req);
    if (!user) return null;

    const acc = await query("select id, email from accounts where firebase_uid = $1", [user.uid]);
    if (!acc.rows.length) return null;

    const adm = await query("select * from admin_team where account_id = $1", [acc.rows[0].id]);
    if (!adm.rows.length) return null;

    const row = adm.rows[0];
    return {
        user,
        accountId: acc.rows[0].id,
        name: row.display_name || row.name || acc.rows[0].email || "Admin",
    };
}