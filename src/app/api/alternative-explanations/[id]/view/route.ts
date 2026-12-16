import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { recordAlternativeExplanationView } from "@/lib/backend/teacher-services";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const student = await requireApiProfile("student");
    const { id } = await params;
    const viewCount = await recordAlternativeExplanationView(student, id);
    return NextResponse.json({ viewCount });
  } catch (err) {
    return handleApiError(err);
  }
}
