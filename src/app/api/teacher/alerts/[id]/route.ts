import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { updateLearningAlertStatus } from "@/lib/backend/teacher-services";
import { alertActionSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id } = await params;
    const body = await req.json();
    const parsed = alertActionSchema.parse(body);
    const alert = await updateLearningAlertStatus(teacher, id, parsed);
    return NextResponse.json({ alert });
  } catch (err) {
    return handleApiError(err);
  }
}
