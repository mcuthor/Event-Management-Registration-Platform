import { createHash } from "crypto";

const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

type UploadResult = { ok: true; url: string | null } | { ok: false; error: string };

/**
 * Signed upload to Cloudinary's REST API (no SDK needed).
 * If Cloudinary isn't configured, returns url: null so local development still works.
 */
export async function uploadImage(file: File, folder: string, maxMb = 2): Promise<UploadResult> {
  if (!ALLOWED.includes(file.type)) return { ok: false, error: "Use a PNG, JPG or WebP image" };
  if (file.size > maxMb * 1024 * 1024) return { ok: false, error: `Image must be ${maxMb} MB or smaller` };

  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !apiSecret) return { ok: true, url: null };

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", apiKey);
  body.append("timestamp", timestamp);
  body.append("folder", folder);
  body.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: "POST",
    body,
  });
  if (!res.ok) return { ok: false, error: "Image upload failed. Try again." };
  const data = (await res.json()) as { secure_url: string };
  return { ok: true, url: data.secure_url };
}
