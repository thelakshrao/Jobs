import { api } from "@/lib/apiClient";

export async function fetchOpenJobs() {
    const data = await api("/api/jobs");
    const jobs = Array.isArray(data?.jobs) ? data.jobs : Array.isArray(data) ? data : [];
    const today = new Date().toISOString().split("T")[0];
    return jobs.filter(
        (job) => !job.applicationDeadline || job.applicationDeadline >= today
    );
}

export async function fetchSavedJobIds() {
    try {
        const data = await api("/api/saved-jobs");
        const list = Array.isArray(data?.savedJobs)
            ? data.savedJobs
            : Array.isArray(data?.jobIds)
                ? data.jobIds
                : Array.isArray(data)
                    ? data
                    : [];
        return list.map((item) => (typeof item === "string" ? item : item.jobId || item.id)).filter(Boolean);
    } catch {
        return [];
    }
}