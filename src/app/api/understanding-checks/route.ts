import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { recordUnderstandingCheck } from "@/lib/backend/lessons-quizzes-service";
import { understandingCheckSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const student = await requireApiProfile("student");
    const body = await req.json();
    const parsed = understandingCheckSchema.parse(body);
    const check = await recordUnderstandingCheck(student, parsed);
    return NextResponse.json({ check }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
