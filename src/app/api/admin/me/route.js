import { query } from "@/lib/azureDb";
import { adminAuth } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function GET(req) {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return Response.json({ error: "unauthorized" }, { status: 401 });

    let decoded;
    try {
        decoded = await adminAuth.verifyIdToken(token);
    } catch {
        return Response.json({ error: "unauthorized" }, { status: 401 });
    }

    const { rows } = await query(
        `SELECT a.id AS account_id, a.email, a.phone, t.display_name, t.department, t.roles, t.status, t.employee_id
     FROM accounts a
     JOIN admin_team t ON t.account_id = a.id
     WHERE a.firebase_uid = $1
     LIMIT 1`,
        [decoded.uid]
    );

    const staff = rows[0];
    if (!staff || staff.status !== "active") {
        return Response.json({ error: "forbidden" }, { status: 403 });
    }

    return Response.json({
        exists: true,
        staff: {
            accountId: staff.account_id,
            name: staff.display_name || "",
            email: staff.email || decoded.email || "",
            phone: staff.phone || "",
            department: staff.department || "",
            roles: staff.roles || [],
            status: staff.status,
            employeeId: staff.employee_id || "",
        },
    });
}