const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
const RESUME_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_RESUME_PRESET;

async function upload(file, preset, type) {
  if (!CLOUD_NAME || !preset) throw new Error("Cloudinary env vars are missing");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("upload_preset", preset);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${type}/upload`,
    { method: "POST", body: fd },
  );
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.error?.message || "Upload failed");
  }
  return res.json();
}

export async function uploadToCloudinary(file) {
  const d = await upload(file, UPLOAD_PRESET, "image");
  return d.secure_url;
}

export async function uploadResumePdf(file) {
  const d = await upload(file, RESUME_PRESET, "raw");
  return { url: d.secure_url, name: file.name, size: file.size };
}