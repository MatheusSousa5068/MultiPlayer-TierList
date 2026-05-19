"use client";

import { nanoid } from "nanoid";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "item-images";
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export type UploadResult =
  | { status: "ok"; url: string }
  | { status: "error"; message: string };

export async function uploadItemImage(file: File): Promise<UploadResult> {
  if (file.size > MAX_BYTES) {
    return { status: "error", message: "Image must be 5 MB or smaller" };
  }
  if (!ALLOWED.includes(file.type)) {
    return { status: "error", message: "Use PNG, JPEG, WEBP, or GIF" };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { status: "error", message: "Sign in to upload images" };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
  const path = `${user.id}/${nanoid(16)}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) {
    return { status: "error", message: error.message };
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { status: "ok", url: data.publicUrl };
}
