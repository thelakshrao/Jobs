import { api } from "@/lib/apiClient";

// Same name as before, now saves to Azure through /api/account/sync.
// options: { name, phone (true = use the Google phone, or a phone string), login }
export async function saveUser(user, { name, phone, login } = {}) {
    await api("/api/account/sync", {
        method: "POST",
        body: JSON.stringify({
            name: name || user.displayName || "",
            phone: phone === true ? user.phoneNumber || "" : phone || "",
            login: !!login,
            createApplicant: !!(name || phone),
        }),
    });
}