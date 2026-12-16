import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireApiProfile } from "@/lib/auth/session";
import { LOCAL_UPLOADS_DIR } from "@/lib/local-db/sqlite";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    await requireApiProfile();
    const { path: segments } = await params;
    if (!segments || segments.length !== 3) {
      return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
    }

    const resolved = path.resolve(LOCAL_UPLOADS_DIR, ...segments);
    const rootResolved = path.resolve(LOCAL_UPLOADS_DIR);
    if (!resolved.startsWith(rootResolved + path.sep) || !fs.existsSync(resolved)) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
    const buffer = fs.readFileSync(resolved);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
}
