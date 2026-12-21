import { useState } from "react";
import { api } from "@/lib/apiClient";

export function usePhotoUpload(setForm) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please pick a JPG, PNG or WEBP image");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image must be under 5 MB");
      return;
    }

    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "photo");
      const { url } = await api("/api/upload", { method: "POST", body: fd });
      await api("/api/profile", { method: "PATCH", body: JSON.stringify({ photoURL: url }) });
      setForm((prev) => ({ ...prev, photoURL: url }));
    } catch (e) {
      console.error(e);
      setError(e.message || "Upload failed — please try again.");
    } finally {
      setUploading(false);
    }
  };

  return { uploading, error, upload };
}