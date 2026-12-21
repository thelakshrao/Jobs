import { adminAuth } from "@/lib/firebaseAdmin";

// Use in every API route. Returns the decoded Firebase user, or null.
// decoded.uid is the Firebase login ID, decoded.email is the email.
export async function requireUser(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}
