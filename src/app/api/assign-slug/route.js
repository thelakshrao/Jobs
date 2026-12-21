import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { ensureSlug } from "@/lib/slugServer";

// The slug is now assigned for the logged-in user only (from the verified token).
export async function POST(req) {
  const user = await requireUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  try {
    const acc = await query("select id, email from accounts where firebase_uid = $1", [user.uid]);
    if (!acc.rows.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    const slug = await ensureSlug(acc.rows[0].id, acc.rows[0].email || user.email);
    if (!slug) return NextResponse.json({ error: "No applicant profile" }, { status: 404 });

    return NextResponse.json({ slug });
  } catch (err) {
    console.error("assign-slug error:", err);
    return NextResponse.json({ error: "Could not assign slug" }, { status: 500 });
  }
}