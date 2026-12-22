import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";

export async function GET(req) {
    try {
        const email = (new URL(req.url).searchParams.get("email") || "").trim().toLowerCase();
        if (!email) return NextResponse.json({ isAdmin: false });

        const res = await query(
            `SELECT 1
       FROM admin_team a
       INNER JOIN accounts acc ON acc.id = a.account_id
       WHERE LOWER(acc.email) = $1
       LIMIT 1`,
            [email]
        );

        return NextResponse.json({ isAdmin: res.rows.length > 0 });
    } catch {
        return NextResponse.json({ isAdmin: false });
    }
}