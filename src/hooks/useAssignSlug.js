import { useEffect } from "react";
import { api } from "@/lib/apiClient";

export function useAssignSlug(user, profile, setProfile) {
  useEffect(() => {
    if (!user || profile?.slug) return;

    async function assign() {
      try {
        const data = await api("/api/assign-slug", { method: "POST" });
        if (data.slug) {
          setProfile((p) => ({ ...p, slug: data.slug }));
        }
      } catch (err) {
        console.error("useAssignSlug error:", err);
      }
    }

    assign();
  }, [user?.uid, profile?.slug]);
}