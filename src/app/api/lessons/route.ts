import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createLesson,
  listAllAccessibleLessons,
} from "@/lib/backend/lessons-quizzes-service";
import { lessonSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireApiProfile();
    const lessons = await listAllAccessibleLessons(user);
    return NextResponse.json({ lessons });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const body = await req.json();
    const parsed = lessonSchema.parse(body);
    const lesson = await createLesson(teacher, parsed);
    return NextResponse.json({ lesson }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
