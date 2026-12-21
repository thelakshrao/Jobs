import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireAdmin } from "@/lib/requireAdmin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ["Applied", "Shortlisted", "Interview", "Hired", "Rejected"];
const STAMP = {
    Shortlisted: "shortlistedAt",
    Interview: "interviewAt",
    Hired: "hiredAt",
    Rejected: "rejectedAt",
};

// POST { applicationId, status, note } - staff moves an applicant through the pipeline.
export async function POST(req) {
    const admin = await requireAdmin(req);
    if (!admin) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

    try {
        const { applicationId, status, note } = await req.json();
        if (!UUID.test(String(applicationId || ""))) {
            return NextResponse.json({ error: "Invalid application" }, { status: 400 });
        }
        if (!STATUSES.includes(status)) {
            return NextResponse.json({ error: "Invalid status" }, { status: 400 });
        }

        const cur = await query("select old_data from job_applications where id = $1", [applicationId]);
        if (!cur.rows.length) return NextResponse.json({ error: "Application not found" }, { status: 404 });

        const old = cur.rows[0].old_data || {};
        const nowIso = new Date().toISOString();
        const patch = {
            statusUpdatedBy: admin.name,
            applicationViewedAt: old.applicationViewedAt || nowIso,
        };
        if (STAMP[status]) patch[STAMP[status]] = nowIso;

        const text = String(note || "").trim();
        if (text) {
            patch.notes = [
                ...(Array.isArray(old.notes) ? old.notes : []),
                { text: `[${status}] ${text}`, author: admin.name, createdAt: nowIso },
            ];
        }

        await query(
            `update job_applications
          set status = $2,
              status_updated_at = now(),
              old_data = coalesce(old_data, '{}'::jsonb) || $3::jsonb
        where id = $1`,
            [applicationId, status, JSON.stringify(patch)],
        );

        return NextResponse.json({ ok: true, notes: patch.notes || old.notes || [] });
    } catch (err) {
        console.error("admin status error:", err);
        return NextResponse.json({ error: "Could not update status" }, { status: 500 });
    }
}