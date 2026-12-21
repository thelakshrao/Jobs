import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { shapeProfile } from "@/lib/shapers";

// GET /api/profile/<slug>  - a job seeker's public profile page.
// Anyone can open it. What they see depends on who they are:
//   not logged in     -> no email, phone or resume
//   logged in         -> email and phone, no resume
//   recruiter / staff -> email, phone and resume
export async function GET(req, { params }) {
    try {
        const { slug } = await params;
        const clean = String(slug || "").toLowerCase().trim();
        if (!clean) return NextResponse.json({ error: "Profile not found" }, { status: 404 });

        const r = await query(
            `select a.*, acc.email, acc.phone, acc.firebase_uid
         from applicants a
         join accounts acc on acc.id = a.account_id
        where a.slug = $1`,
            [clean],
        );
        if (!r.rows.length) return NextResponse.json({ error: "Profile not found" }, { status: 404 });
        const row = r.rows[0];

        const viewerUser = await requireUser(req); // null when not logged in
        const viewer = { owner: false, loggedIn: !!viewerUser, employer: false, staff: false };

        if (viewerUser) {
            viewer.owner = viewerUser.uid === row.firebase_uid;
            if (!viewer.owner) {
                const v = await query(
                    `select exists(select 1 from employers e join accounts x on x.id = e.account_id where x.firebase_uid = $1) as employer,
                  exists(select 1 from admin_team t join accounts x on x.id = t.account_id where x.firebase_uid = $1) as staff`,
                    [viewerUser.uid],
                );
                viewer.employer = v.rows[0].employer;
                viewer.staff = v.rows[0].staff;
            }
        }

        const profile = shapeProfile(row, { email: row.email, phone: row.phone }, row.firebase_uid);

        if (!viewer.owner) {
            if (!viewer.loggedIn) {
                delete profile.email;
                delete profile.phone;
                delete profile.countryCode;
            }
            if (!(viewer.employer || viewer.staff)) {
                delete profile.resumeURL;
                profile.resume = null;
            }
        }

        return NextResponse.json({
            profile,
            profileUid: row.firebase_uid,
            uid: viewer.owner ? viewerUser.uid : null,
            viewer,
        });
    } catch (err) {
        console.error("profile slug error:", err);
        return NextResponse.json({ error: "Could not load profile" }, { status: 500 });
    }
}