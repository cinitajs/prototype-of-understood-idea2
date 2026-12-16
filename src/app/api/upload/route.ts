import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile, ServiceError } from "@/lib/auth/session";
import { LOCAL_UPLOADS_DIR } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireApiProfile();
    const formData = await req.formData();
    const file = formData.get("file");
    const bucketParam = String(formData.get("bucket") || "lesson-resources");
    const bucket =
      bucketParam === "student-explanations"
        ? "student-explanations"
        : "lesson-resources";

    if (!(file instanceof File)) {
      throw new ServiceError("Please attach a file to upload.", 400);
    }

    if (bucket === "lesson-resources" && user.role !== "teacher") {
      throw new ServiceError("Only teachers can upload lesson resources.", 403);
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ServiceError("File size must not exceed 10 MB.", 400);
    }

    if (!ALLOWED_UPLOAD_MIME_TYPES.has(file.type)) {
      throw new ServiceError(
        `Unsupported file type (${file.type || "unknown"}). Allowed: images, PDF, audio, or MP4/WebM video.`,
        400
      );
    }

    const ext = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "") || ".bin";
    const safeFileName = `${crypto.randomUUID()}${ext}`;
    const objectPath = `${user.id}/${safeFileName}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
      const { error } = await supabase.storage
        .from(bucket)
        .upload(objectPath, bytes, { contentType: file.type, upsert: false });
      if (error) {
        throw new ServiceError(error.message, 400);
      }
      const { data: pub } = supabase.storage.from(bucket).getPublicUrl(objectPath);
      return NextResponse.json({
        url: pub.publicUrl,
        name: file.name,
        type: file.type,
        size: file.size,
      });
    }

    const userDir = path.join(LOCAL_UPLOADS_DIR, bucket, user.id);
    fs.mkdirSync(userDir, { recursive: true });
    fs.writeFileSync(path.join(userDir, safeFileName), bytes);

    return NextResponse.json({
      url: `/api/uploads/${bucket}/${user.id}/${safeFileName}`,
      name: file.name,
      type: file.type,
      size: file.size,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
