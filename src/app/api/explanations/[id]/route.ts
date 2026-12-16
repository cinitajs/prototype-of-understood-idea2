import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createOrUpdateExplanation,
  moderateExplanation,
} from "@/lib/backend/student-services";
import { explanationSchema, moderationSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const body = await req.json();

    if (user.role === "teacher") {
      const parsed = moderationSchema.parse(body);
      const explanation = await moderateExplanation(user, id, parsed);
      return NextResponse.json({ explanation });
    }

    const parsed = explanationSchema.parse(body);
    const explanation = await createOrUpdateExplanation(user, parsed, id);
    return NextResponse.json({ explanation });
  } catch (err) {
    return handleApiError(err);
  }
}
