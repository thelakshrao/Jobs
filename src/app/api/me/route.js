import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { shapeProfile } from "@/lib/shapers";

// The logged-in job seeker's profile and saved job ids.
export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const acc = await query(
            "select id, email, phone from accounts where firebase_uid = $1",
            [user.uid]
        );
        if (!acc.rows.length) return NextResponse.json({ profile: null, savedJobIds: [] });
        const account = acc.rows[0];

        const [app, saved] = await Promise.all([
            query("select * from applicants where account_id = $1", [account.id]),
            query("select job_id from saved_jobs where applicant_id = $1", [account.id]),
        ]);

        return NextResponse.json({
            profile: app.rows[0] ? shapeProfile(app.rows[0], account, user.uid) : null,
            savedJobIds: saved.rows.map((s) => s.job_id),
        });
    } catch (err) {
        console.error("me error:", err);
        return NextResponse.json({ error: "Could not load profile" }, { status: 500 });
    }
}
