import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { parseBlobUrl, signedUrl, ownsResume } from "@/lib/azureBlob";

// GET /api/resume-link?url=<resume url>  ->  { url: short-lived link }
// Allowed for: the owner, staff, recruiters (employers), and the company that got the application.
export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const url = new URL(req.url).searchParams.get("url") || "";
        const parsed = parseBlobUrl(url);
        // Not one of our private files (public image, old link): nothing to sign.
        if (!parsed || parsed.container !== "resumes") return NextResponse.json({ url });

        const acc = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (!acc.rows.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
        const me = acc.rows[0].id;

        let allowed = await ownsResume(me, url);
        if (!allowed) {
            const r = await query(
                `select (exists(select 1 from admin_team where account_id = $1)
              or (exists(select 1 from employers where account_id = $1)
                  and (exists(select 1 from applicants where resume_url = $2)
                       or exists(select 1 from job_applications where resume_url = $2)))
              or exists(select 1
                          from job_applications ja
                          join companies c on c.id = ja.company_id
                          left join company_team ct on ct.company_id = c.id
                         where ja.resume_url = $2
                           and (c.owner_account_id = $1 or ct.employer_id = $1))) as ok`,
                [me, url],
            );
            allowed = r.rows[0].ok;
        }
        if (!allowed) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

        return NextResponse.json({ url: await signedUrl(parsed.container, parsed.name, 15) });
    } catch (err) {
        console.error("resume-link error:", err);
        return NextResponse.json({ error: "Could not open resume" }, { status: 500 });
    }
}