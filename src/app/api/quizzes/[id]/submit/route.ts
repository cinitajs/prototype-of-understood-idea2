import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { submitQuizAttempt } from "@/lib/backend/lessons-quizzes-service";
import { quizSubmissionSchema } from "@/lib/validation";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const student = await requireApiProfile("student");
    const { id } = await params;
    const body = await req.json();
    const parsed = quizSubmissionSchema.parse({ ...body, quiz_id: id });
    const attempt = await submitQuizAttempt(student, parsed);
    return NextResponse.json({ attempt }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
