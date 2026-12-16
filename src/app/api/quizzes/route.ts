import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { createQuizWithQuestions } from "@/lib/backend/lessons-quizzes-service";
import { quizSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const body = await req.json();
    const parsed = quizSchema.parse(body);
    const quiz = await createQuizWithQuestions(teacher, parsed);
    return NextResponse.json({ quiz }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
