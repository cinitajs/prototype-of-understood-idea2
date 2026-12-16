import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  listNotificationsForUser,
  markNotificationsRead,
} from "@/lib/backend/teacher-services";

export async function GET() {
  try {
    const user = await requireApiProfile();
    const notifications = await listNotificationsForUser(user.id);
    return NextResponse.json({ notifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireApiProfile();
    const body = await req.json().catch(() => ({}));
    await markNotificationsRead(user.id, body.id ? String(body.id) : undefined);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
