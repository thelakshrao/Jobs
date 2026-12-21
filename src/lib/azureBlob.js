import { BlobServiceClient, BlobSASPermissions } from "@azure/storage-blob";
import { query } from "@/lib/azureDb";

const g = globalThis;
function getService() {
    if (!g.__azureBlobService) {
        const cs = process.env.AZURE_STORAGE_CONNECTION_STRING;
        if (!cs) throw new Error("AZURE_STORAGE_CONNECTION_STRING is not set");
        g.__azureBlobService = BlobServiceClient.fromConnectionString(cs);
    }
    return g.__azureBlobService;
}

// Saves a file and returns its plain blob URL.
export async function uploadBuffer(container, name, buffer, contentType) {
    const blob = getService().getContainerClient(container).getBlockBlobClient(name);
    await blob.uploadData(buffer, { blobHTTPHeaders: { blobContentType: contentType } });
    return blob.url;
}

// Splits one of our blob URLs into { container, name }. Returns null for any other URL.
export function parseBlobUrl(url) {
    try {
        const u = new URL(url);
        if (u.host !== `${getService().accountName}.blob.core.windows.net`) return null;
        const parts = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
        if (parts.length < 2) return null;
        return { container: parts[0], name: parts.slice(1).join("/") };
    } catch {
        return null;
    }
}

// Short-lived read link for a private file.
export async function signedUrl(container, name, minutes = 15) {
    const blob = getService().getContainerClient(container).getBlobClient(name);
    return blob.generateSasUrl({
        permissions: BlobSASPermissions.parse("r"),
        expiresOn: new Date(Date.now() + minutes * 60 * 1000),
    });
}

// True if this resume URL belongs to the given account.
export async function ownsResume(accountId, url) {
    const p = parseBlobUrl(url);
    if (!p || p.container !== "resumes") return false;
    if (p.name.split("/").includes(accountId)) return true;
    const r = await query(
        `select (exists(select 1 from applicants where account_id = $1 and resume_url = $2)
          or exists(select 1 from job_applications where applicant_id = $1 and resume_url = $2)) as ok`,
        [accountId, url],
    );
    return r.rows[0].ok;
}