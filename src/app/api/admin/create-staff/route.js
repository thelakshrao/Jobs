import crypto from "crypto";
import { query } from "@/lib/azureDb";
import { adminAuth } from "@/lib/firebaseAdmin";
import {
    canAdd,
    isTopTier,
    isMidTier,
    UNIQUE_ROLES,
    generateEmployeeId,
} from "@/lib/adminRoles";

export const runtime = "nodejs";

const PASS_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const makePasscode = (len = 10) =>
    Array.from({ length: len }, () => PASS_CHARS[crypto.randomInt(PASS_CHARS.length)]).join("");

const fail = (status, error, message) =>
    Response.json({ error, message }, { status });

const normalizeRoles = (roles) =>
    Array.isArray(roles)
        ? Array.from(new Set(roles.map((r) => String(r).trim()).filter(Boolean)))
        : [];

async function ensureAccountRow({ firebaseUid, email, phone }) {
    const existing = await query(
        `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
        [firebaseUid]
    );
    if (existing.rows[0]?.id) {
        await query(
            `UPDATE accounts
       SET email = COALESCE(NULLIF($2, ''), email),
           phone = CASE WHEN $3 <> '' THEN $3 ELSE phone END
       WHERE id = $1`,
            [existing.rows[0].id, email, phone]
        );
        return existing.rows[0].id;
    }

    const inserted = await query(
        `INSERT INTO accounts (firebase_uid, email, phone, status, created_at)
     VALUES ($1, $2, NULLIF($3, ''), 'active', NOW())
     RETURNING id`,
        [firebaseUid, email, phone]
    );
    return inserted.rows[0].id;
}

export async function POST(req) {
    // 1. Verify caller via Firebase Auth
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) return fail(401, "unauthorized", "Please log in again.");

    let decoded;
    try {
        decoded = await adminAuth.verifyIdToken(token);
    } catch {
        return fail(401, "unauthorized", "Session expired. Please log in again.");
    }

    // 2. Validate body early
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const department = String(body.department || "").trim() || null;
    const roles = normalizeRoles(body.roles);

    if (!name || !email || roles.length === 0) {
        return fail(400, "invalid", "Name, email and at least one role are required.");
    }

    // 3. Parallel lookup: caller account + all admin_team rows
    const [callerAccRes, allStaffRes] = await Promise.all([
        query(
            `SELECT a.id AS account_id, t.roles, t.status
       FROM accounts a
       LEFT JOIN admin_team t ON t.account_id = a.id
       WHERE a.firebase_uid = $1
       LIMIT 1`,
            [decoded.uid]
        ),
        query(`SELECT account_id, employee_id, roles FROM admin_team`),
    ]);

    const caller = callerAccRes.rows[0];
    const callerRoles = Array.isArray(caller?.roles) ? caller.roles : [];
    if (!caller || caller.status !== "active" || !canAdd(callerRoles)) {
        return fail(403, "forbidden", "You are not allowed to add staff.");
    }
    if (!isTopTier(callerRoles) && (isTopTier(roles) || isMidTier(roles))) {
        return fail(403, "forbidden-role", "You cannot assign that role.");
    }

    const staffRows = allStaffRes.rows;
    const takenUnique = staffRows.flatMap((r) =>
        (Array.isArray(r.roles) ? r.roles : []).filter((role) => UNIQUE_ROLES.includes(role))
    );
    if (roles.some((r) => UNIQUE_ROLES.includes(r) && takenUnique.includes(r))) {
        return fail(409, "role-taken", "One of those roles is already held by someone else.");
    }

    const employeeId = generateEmployeeId(
        staffRows.map((r) => r.employee_id).filter(Boolean)
    );

    // 4. Check existing Firebase Auth account
    let existingUser = null;
    try {
        existingUser = await adminAuth.getUserByEmail(email);
    } catch (err) {
        if (err?.code !== "auth/user-not-found") {
            console.error("create-staff lookup error:", err);
            return fail(500, "lookup-failed", "Could not check this email. Try again.");
        }
    }

    if (existingUser) {
        const targetAccountId = await ensureAccountRow({
            firebaseUid: existingUser.uid,
            email,
            phone,
            displayName: name,
        });

        if (staffRows.some((r) => r.account_id === targetAccountId)) {
            return fail(409, "already-staff", "This person is already an admin staff member.");
        }
        if (!body.confirmExisting) {
            return fail(409, "exists-in-auth", "This email already has a login account.");
        }

        await query(
            `INSERT INTO admin_team (
         account_id, display_name, department, roles, status, employee_id, old_data, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4::text[], 'active', $5, $6::jsonb, NOW(), NOW())
       ON CONFLICT (account_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         department = COALESCE(EXCLUDED.department, admin_team.department),
         roles = EXCLUDED.roles,
         status = 'active',
         employee_id = COALESCE(admin_team.employee_id, EXCLUDED.employee_id),
         updated_at = NOW()`,
            [
                targetAccountId,
                name,
                department,
                roles,
                employeeId,
                JSON.stringify({ addedByFirebaseUid: decoded.uid, mustResetPassword: false }),
            ]
        );

        return Response.json({ uid: existingUser.uid, employeeId, existing: true });
    }

    // 5. Create new Firebase Auth user + Azure account + admin_team row (rollback on error)
    const passcode = makePasscode();
    let user;
    try {
        user = await adminAuth.createUser({
            email,
            password: passcode,
            emailVerified: true,
            displayName: name,
        });
    } catch (err) {
        console.error("create-staff auth create error:", err);
        return fail(500, "create-failed", "Could not create the login account.");
    }

    try {
        const accountId = await ensureAccountRow({
            firebaseUid: user.uid,
            email,
            phone,
            displayName: name,
        });

        await query(
            `INSERT INTO admin_team (
         account_id, display_name, department, roles, status, employee_id, old_data, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4::text[], 'active', $5, $6::jsonb, NOW(), NOW())`,
            [
                accountId,
                name,
                department,
                roles,
                employeeId,
                JSON.stringify({ addedByFirebaseUid: decoded.uid, mustResetPassword: true }),
            ]
        );
    } catch (err) {
        console.error("create-staff pg insert error:", err);
        await adminAuth.deleteUser(user.uid).catch((delErr) => {
            console.error("create-staff rollback error:", delErr);
        });
        return fail(500, "save-failed", "Could not save the staff profile.");
    }

    return Response.json({ uid: user.uid, passcode, employeeId, existing: false });
}
