import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { logoutUser } from "@/lib/backend/auth-service";

export async function POST() {
  try {
    await logoutUser();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
