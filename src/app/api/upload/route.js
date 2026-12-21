import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";
import { uploadBuffer, signedUrl } from "@/lib/azureBlob";

const MB = 1024 * 1024;
const KINDS = {
    resume: {
        container: "resumes",
        folder: "uploads",
        max: 10 * MB,
        types: {
            "application/pdf": ".pdf",
            "application/msword": ".doc",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
        },
    },
    photo: {
        container: "images",
        folder: "profile-photos",
        max: 5 * MB,
        types: { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" },
    },
};

// Form fields: file, kind ("resume" or "photo").
// Resumes are private, so a short-lived viewUrl is returned too.
export async function POST(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

    try {
        const form = await req.formData();
        const file = form.get("file");
        const kind = String(form.get("kind") || "resume");
        const rule = KINDS[kind];

        if (!rule) return NextResponse.json({ error: "Unknown file kind" }, { status: 400 });
        if (!file || typeof file.arrayBuffer !== "function") {
            return NextResponse.json({ error: "No file received" }, { status: 400 });
        }
        const ext = rule.types[file.type];
        if (!ext) return NextResponse.json({ error: "This file type is not allowed" }, { status: 400 });
        if (file.size > rule.max) {
            return NextResponse.json({ error: `File is too large (max ${rule.max / MB} MB)` }, { status: 400 });
        }

        const acc = await query("select id from accounts where firebase_uid = $1", [user.uid]);
        if (!acc.rows.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
        const accountId = acc.rows[0].id;

        const name = `${rule.folder}/${accountId}/${Date.now()}${ext}`;
        const url = await uploadBuffer(rule.container, name, Buffer.from(await file.arrayBuffer()), file.type);

        const out = { url };
        if (kind === "resume") out.viewUrl = await signedUrl(rule.container, name, 30);
        return NextResponse.json(out);
    } catch (err) {
        console.error("upload error:", err);
        return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }
}