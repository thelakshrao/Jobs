import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";

export async function GET() {
    try {
        const result = await query(
            `SELECT * FROM projects ORDER BY created_at DESC LIMIT 200`
        );
        return NextResponse.json({ projects: result.rows });
    } catch (err) {
        console.error("projects GET error:", err);
        return NextResponse.json({ projects: [] }, { status: 500 });
    }
}