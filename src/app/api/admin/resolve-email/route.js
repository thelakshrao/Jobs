import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";

export async function GET(req) {
    try {
        const id = (new URL(req.url).searchParams.get("employeeId") || "").trim();
        if (!id) return NextResponse.json({ email: null });

        const res = await query(
            `SELECT acc.email
       FROM admin_team a
       INNER JOIN accounts acc ON acc.id = a.account_id
       WHERE LOWER(a.employee_id) = LOWER($1)
          OR LOWER(a.old_data->>'employee_id') = LOWER($1)
       LIMIT 1`,
            [id]
        );

        return NextResponse.json({ email: res.rows[0]?.email || null });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}