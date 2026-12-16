import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getCurrentProfile, requireApiProfile } from "@/lib/auth/session";
import { updateOwnProfile } from "@/lib/backend/auth-service";
import { profileUpdateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const { profile, mode } = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ profile: null, mode }, { status: 401 });
    }
    return NextResponse.json({ profile, mode });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireApiProfile();
    const body = await req.json();
    const parsed = profileUpdateSchema.parse(body);
    const updated = await updateOwnProfile(user.id, user.role, parsed);
    return NextResponse.json({ profile: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
