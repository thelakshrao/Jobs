import { query } from "@/lib/azureDb";

// Gives an applicant a unique public slug (from the email) if they have none.
// Returns the slug, or null if this account has no applicant profile.
export async function ensureSlug(accountId, email) {
    const cur = await query("select slug from applicants where account_id = $1", [accountId]);
    if (!cur.rows.length) return null;
    if (cur.rows[0].slug) return cur.rows[0].slug;

    const base =
        (email || "user").split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "") || "user";

    for (let i = 0; i <= 9999; i++) {
        const candidate = i === 0 ? base : `${base}${i}`;
        try {
            const r = await query(
                "update applicants set slug = $1, updated_at = now() where account_id = $2 and slug is null returning slug",
                [candidate, accountId],
            );
            if (r.rows.length) return r.rows[0].slug;
            const again = await query("select slug from applicants where account_id = $1", [accountId]);
            return again.rows[0]?.slug ?? null;
        } catch (e) {
            if (e.code === "23505") continue; // slug already taken, try the next one
            throw e;
        }
    }
    throw new Error("Could not generate unique slug");
}