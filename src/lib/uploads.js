import { api } from "@/lib/apiClient";

// All uploads go to Azure Blob Storage through /api/upload.
async function send(file, kind) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    return api("/api/upload", { method: "POST", body: fd });
}

// Photos are public links (the "images" container). Returns the URL.
export async function uploadPhotoFile(file) {
    const { url } = await send(file, "photo");
    return url;
}

// Resumes are private (the "resumes" container). Returns { url, name, size }.
export async function uploadResumeFile(file) {
    const { url } = await send(file, "resume");
    return { url, name: file.name, size: file.size };
}