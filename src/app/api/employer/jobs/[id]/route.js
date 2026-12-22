import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;
        const res = await query(`SELECT * FROM jobs WHERE id = $1 LIMIT 1`, [id]);
        const r = res.rows[0];
        if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });

        return NextResponse.json({
            job: {
                ...(r.old_data || {}),
                id: r.id,
                title: r.title,
                description: r.description,
                status: r.status,
                jobType: r.job_type,
                city: r.city,
                country: r.country,
                skills: r.skills || [],
            },
        });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;
        const body = await req.json();

        if (body.status && Object.keys(body).length === 1) {
            await query(`UPDATE jobs SET status = $1, updated_at = NOW() WHERE id = $2`, [body.status, id]);
            return NextResponse.json({ ok: true });
        }

        await query(
            `UPDATE jobs
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           status = COALESCE($3, status),
           city = COALESCE($4, city),
           country = COALESCE($5, country),
           job_type = COALESCE($6, job_type),
           skills = COALESCE($7, skills),
           old_data = COALESCE(old_data, '{}'::jsonb) || $8::jsonb,
           updated_at = NOW()
       WHERE id = $9`,
            [
                body.title ?? null,
                body.description ?? null,
                body.status ?? null,
                body.city ?? null,
                body.targetCountry ?? body.country ?? null,
                body.jobType ?? body.type ?? null,
                Array.isArray(body.skills) ? body.skills : null,
                JSON.stringify(body),
                id,
            ]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function DELETE(req, { params }) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const { id } = await params;
        await query(`DELETE FROM jobs WHERE id = $1`, [id]);
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}