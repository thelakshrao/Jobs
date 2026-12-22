import { api } from "@/lib/apiClient";

export async function getEmployerDestination(uid, { redirect } = {}) {
  const wantsCreateJob = redirect === "create-job";

  const empLoggedOut =
    typeof window !== "undefined" &&
    sessionStorage.getItem("empLoggedOut") === "true";

  if (empLoggedOut) {
    return `/employer/onboarding?mode=switch${wantsCreateJob ? "&redirect=create-job" : ""
      }`;
  }

  try {
    const data = await api("/api/employer/me");
    if (data?.exists || data?.employer) {
      return wantsCreateJob
        ? "/employer/dashboard/create-job"
        : "/employer/dashboard";
    }
    return `/employer/onboarding${wantsCreateJob ? "?redirect=create-job" : ""}`;
  } catch {
    return `/employer/onboarding${wantsCreateJob ? "?redirect=create-job" : ""}`;
  }
}