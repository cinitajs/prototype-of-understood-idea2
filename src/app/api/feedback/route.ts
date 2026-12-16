import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  listOwnLessonFeedback,
  submitLessonFeedback,
} from "@/lib/backend/student-services";
import { lessonFeedbackSchema } from "@/lib/validation";

export async function GET() {
  try {
    const student = await requireApiProfile("student");
    const feedback = await listOwnLessonFeedback(student);
    return NextResponse.json({ feedback });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const student = await requireApiProfile("student");
    const body = await req.json();
    const parsed = lessonFeedbackSchema.parse(body);
    const feedback = await submitLessonFeedback(student, parsed);
    return NextResponse.json({ feedback }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
