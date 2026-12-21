import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { ownsResume } from "@/lib/azureBlob";

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

// Nested objects are merged, everything else is replaced (same as Firestore merge).
function deepMerge(base, patch) {
    const out = { ...(isObj(base) ? base : {}) };
    for (const [k, v] of Object.entries(patch)) {
        if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
        out[k] = isObj(v) && isObj(out[k]) ? deepMerge(out[k], v) : v;
    }
    return out;
}

const str = (v) => (v === null || v === undefined || v === "" ? null : String(v).slice(0, 2000));

// PATCH /api/profile  - body is a partial profile (same shape the pages already use).
// Key fields are copied into their columns; the full profile is kept in old_data.
export async function PATCH(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const body = await req.json();
        if (!isObj(body)) return NextResponse.json({ error: "Invalid data" }, { status: 400 });

        // These are controlled by the server, never by the browser.
        const patch = { ...body };
        delete patch.slug;
        delete patch.uid;
        delete patch.email;

        const acc = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (!acc.rows.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
        const me = acc.rows[0].id;

        const cur = await query("select old_data from applicants where account_id = $1", [me]);
        if (!cur.rows.length) {
            return NextResponse.json({ error: "Only job seekers have a profile" }, { status: 404 });
        }

        const has = (k) => Object.prototype.hasOwnProperty.call(patch, k);
        const vals = [me];
        const sets = [];
        const add = (col, v, cast = "") => {
            vals.push(v);
            sets.push(`${col} = $${vals.length}${cast}`);
        };

        if (has("name")) add("full_name", str(patch.name));
        if (has("firstName")) add("first_name", str(patch.firstName));
        if (has("lastName")) add("last_name", str(patch.lastName));
        if (has("title")) add("headline", str(patch.title));
        if (has("bio")) add("bio", str(patch.bio));
        if (has("city")) add("city", str(patch.city));
        if (has("state")) add("state", str(patch.state));
        if (has("country")) add("country", str(patch.country));
        if (has("location")) add("location", str(patch.location));
        if (has("linkedin")) add("linkedin_url", str(patch.linkedin));
        if (has("github")) add("github_url", str(patch.github));
        if (has("twitter")) add("twitter_url", str(patch.twitter));
        if (has("portfolio")) add("portfolio_url", str(patch.portfolio));
        if (has("profileType")) add("profile_type", str(patch.profileType));
        if (has("photoURL")) add("photo_url", str(patch.photoURL));

        if (has("resumeURL")) {
            const url = str(patch.resumeURL);
            if (url && !(await ownsResume(me, url))) {
                return NextResponse.json({ error: "Invalid resume" }, { status: 400 });
            }
            add("resume_url", url);
        }

        const skills = isObj(patch.about) && Array.isArray(patch.about.skills) ? patch.about.skills : patch.skills;
        if (Array.isArray(skills)) add("skills", skills.map((s) => String(s)).slice(0, 100));

        const merged = deepMerge(cur.rows[0].old_data || {}, patch);
        add("old_data", JSON.stringify(merged), "::jsonb");

        await query(`update applicants set ${sets.join(", ")}, updated_at = now() where account_id = $1`, vals);

        // The simple profile saves "+91 98765..." in one field. Only plain numbers go to the account.
        const phone = str(patch.phone);
        if (phone && !phone.trim().startsWith("+")) {
            await query("update accounts set phone = $2 where id = $1", [me, phone]);
        }

        return NextResponse.json({ ok: true });
    } catch (err) {
        console.error("profile PATCH error:", err);
        return NextResponse.json({ error: "Could not save profile" }, { status: 500 });
    }
}