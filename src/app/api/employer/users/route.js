import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { searchParams } = new URL(req.url);
        const raw = searchParams.get("uids") || "";
        const uids = [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))];
        if (!uids.length) return NextResponse.json({ users: {} });

        const res = await query(
            `SELECT u.account_id,
              acc.firebase_uid,
              u.full_name,
              u.first_name,
              u.last_name,
              u.photo_url,
              u.slug,
              u.headline
       FROM applicants u
       LEFT JOIN accounts acc ON acc.id = u.account_id
       WHERE u.account_id::text = ANY($1::text[])
          OR acc.firebase_uid = ANY($1::text[])`,
            [uids]
        );

        const users = {};
        for (const d of res.rows) {
            const info = {
                name: d.full_name || `${d.first_name || ""} ${d.last_name || ""}`.trim() || "Applicant",
                photoURL: d.photo_url || "",
                slug: d.slug || "",
                headline: d.headline || "",
            };
            if (d.account_id) users[d.account_id] = info;
            if (d.firebase_uid) users[d.firebase_uid] = info;
        }

        return NextResponse.json({ users });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}