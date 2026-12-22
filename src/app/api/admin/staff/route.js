import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

async function requireActiveAdmin(user) {
    const res = await query(
        `SELECT a.account_id, a.status, a.roles, a.old_data
         FROM admin_team a
         INNER JOIN accounts acc ON acc.id = a.account_id
         WHERE acc.firebase_uid = $1
         LIMIT 1`,
        [user.uid]
    );
    const row = res.rows[0];
    if (!row || row.status !== "active") return null;
    return row;
}

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const res = await query(
            `SELECT a.account_id,
                    a.display_name,
                    a.department,
                    a.roles,
                    a.status,
                    a.employee_id,
                    a.old_data,
                    a.created_at,
                    a.updated_at,
                    acc.email,
                    acc.phone,
                    acc.firebase_uid
             FROM admin_team a
             INNER JOIN accounts acc ON acc.id = a.account_id
             ORDER BY a.created_at DESC NULLS LAST`
        );

        const staff = res.rows.map((r) => {
            const old = r.old_data || {};
            return {
                ...old,
                id: r.account_id,
                account_id: r.account_id,
                uid: r.firebase_uid,
                name: r.display_name || old.name || "Admin",
                display_name: r.display_name || old.name || "Admin",
                department: r.department || old.department || "",
                email: r.email || old.email || "",
                phone: r.phone || old.phone || "",
                employee_id: r.employee_id || old.employee_id || "",
                roles: Array.isArray(r.roles) ? r.roles : Array.isArray(old.roles) ? old.roles : ["Staff"],
                status: r.status || old.status || "active",
                createdAt: r.created_at || old.createdAt || null,
            };
        });

        return NextResponse.json({ staff });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const { id, account_id, name, display_name, department, phone, roles, status } = await req.json();
        const targetId = id || account_id;
        if (!targetId) return NextResponse.json({ error: "Missing staff id" }, { status: 400 });

        const nextName = display_name ?? name ?? null;
        const patch = {
            ...(nextName !== null ? { name: nextName } : {}),
            ...(department !== undefined ? { department } : {}),
            ...(phone !== undefined ? { phone } : {}),
            ...(roles !== undefined ? { roles } : {}),
            ...(status !== undefined ? { status } : {}),
            updatedAt: new Date().toISOString(),
        };

        await query(
            `UPDATE admin_team
             SET display_name = COALESCE($1, display_name),
                 department = COALESCE($2, department),
                 roles = COALESCE($3::text[], roles),
                 status = COALESCE($4, status),
                 old_data = COALESCE(old_data, '{}'::jsonb) || $5::jsonb,
                 updated_at = NOW()
             WHERE account_id = $6`,
            [
                nextName,
                department ?? null,
                Array.isArray(roles) ? roles : null,
                status ?? null,
                JSON.stringify(patch),
                targetId,
            ]
        );

        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function DELETE(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!(await requireActiveAdmin(user))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const id = new URL(req.url).searchParams.get("id");
        if (!id) return NextResponse.json({ error: "Missing staff id" }, { status: 400 });

        await query(`DELETE FROM admin_team WHERE account_id = $1`, [id]);
        return NextResponse.json({ ok: true });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}