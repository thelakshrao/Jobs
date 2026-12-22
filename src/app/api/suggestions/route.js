import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const type = searchParams.get("type");

        if (type === "skills") {
            const result = await query(
                `SELECT id, name, "group"
         FROM skill_suggestions
         WHERE approved = true
         ORDER BY name ASC
         LIMIT 2000`
            );
            return NextResponse.json(
                { skills: result.rows },
                { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
            );
        }

        if (type === "companies") {
            const result = await query(
                `SELECT DISTINCT company
         FROM companies
         WHERE company IS NOT NULL AND TRIM(company) <> ''
         ORDER BY company ASC
         LIMIT 500`
            );
            return NextResponse.json(
                { companies: result.rows.map((r) => r.company) },
                { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
            );
        }

        return NextResponse.json({ error: "Invalid type parameter" }, { status: 400 });
    } catch (err) {
        console.error("suggestions GET error:", err);
        return NextResponse.json({ skills: [], companies: [] }, { status: 500 });
    }
}

export async function POST(request) {
    try {
        const user = await requireUser(request);
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id, name, group } = await request.json();
        if (!id || !name) {
            return NextResponse.json({ error: "Missing id or name" }, { status: 400 });
        }

        await query(
            `INSERT INTO skill_suggestions (id, name, "group", approved, created_by, created_at)
       VALUES ($1, $2, $3, false, $4, NOW())
       ON CONFLICT (id) DO NOTHING`,
            [id, name.trim(), group || "", user.uid]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("suggestions POST error:", err);
        return NextResponse.json({ error: "Could not submit skill" }, { status: 500 });
    }
}