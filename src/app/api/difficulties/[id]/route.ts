import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { respondToDifficultyReport } from "@/lib/backend/student-services";
import { difficultyResponseSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id } = await params;
    const body = await req.json();
    const parsed = difficultyResponseSchema.parse(body);
    const report = await respondToDifficultyReport(teacher, id, parsed);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}
