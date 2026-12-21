import crypto from "crypto";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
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

export async function POST(req) {
    // 1. Verify the caller is an active admin who may add staff
    const token = req.headers.get("authorization")?.replace("Bearer ", "");
    if (!token) return fail(401, "unauthorized", "Please log in again.");

    let decoded;
    try {
        decoded = await adminAuth.verifyIdToken(token);
    } catch {
        return fail(401, "unauthorized", "Session expired. Please log in again.");
    }

    const meSnap = await adminDb.collection("admin_staff").doc(decoded.uid).get();
    const me = meSnap.data();
    if (!me || me.status !== "active" || !canAdd(me.roles || [])) {
        return fail(403, "forbidden", "You are not allowed to add staff.");
    }

    // 2. Validate input
    const body = await req.json().catch(() => ({}));
    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const phone = (body.phone || "").trim();
    const roles = Array.isArray(body.roles)
        ? body.roles.map((r) => String(r).trim()).filter(Boolean)
        : [];

    if (!name || !email || roles.length === 0) {
        return fail(400, "invalid", "Name, email and at least one role are required.");
    }
    if (!isTopTier(me.roles) && (isTopTier(roles) || isMidTier(roles))) {
        return fail(403, "forbidden-role", "You cannot assign that role.");
    }

    // 3. Existing staff: unique-role check + next employee ID
    const allStaff = await adminDb.collection("admin_staff").get();
    const takenUnique = allStaff.docs.flatMap((d) =>
        (d.data().roles || []).filter((r) => UNIQUE_ROLES.includes(r)),
    );
    if (roles.some((r) => UNIQUE_ROLES.includes(r) && takenUnique.includes(r))) {
        return fail(409, "role-taken", "One of those roles is already held by someone else.");
    }
    const employeeId = generateEmployeeId(allStaff.docs.map((d) => d.data().employee_id));

    const now = new Date().toISOString();
    const baseDoc = {
        name,
        email,
        phone,
        employee_id: employeeId,
        roles,
        status: "active",
        addedBy: decoded.uid,
        createdAt: now,
        updatedAt: now,
    };

    // 4. Does a login account already exist for this email? (asks Firebase Auth directly)
    let existingUser = null;
    try {
        existingUser = await adminAuth.getUserByEmail(email);
    } catch (err) {
        if (err.code !== "auth/user-not-found") {
            console.error(err);
            return fail(500, "lookup-failed", "Could not check this email. Try again.");
        }
    }

    if (existingUser) {
        if (allStaff.docs.some((d) => d.id === existingUser.uid)) {
            return fail(409, "already-staff", "This person is already an admin staff member.");
        }
        if (!body.confirmExisting) {
            return fail(409, "exists-in-auth", "This email already has a login account.");
        }
        await adminDb
            .collection("admin_staff")
            .doc(existingUser.uid)
            .set({ ...baseDoc, mustResetPassword: false });
        return Response.json({ uid: existingUser.uid, employeeId, existing: true });
    }

    // 5. Brand-new person: create Auth user (verified) + Firestore doc together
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
        console.error(err);
        return fail(500, "create-failed", "Could not create the login account.");
    }

    try {
        await adminDb
            .collection("admin_staff")
            .doc(user.uid)
            .set({ ...baseDoc, mustResetPassword: true });
    } catch (err) {
        console.error(err);
        await adminAuth.deleteUser(user.uid); // never leave a half-created account
        return fail(500, "save-failed", "Could not save the staff profile.");
    }

    return Response.json({ uid: user.uid, passcode, employeeId, existing: false });
}