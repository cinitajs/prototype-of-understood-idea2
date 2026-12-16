import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { createDiscussionAnswer } from "@/lib/backend/student-services";
import { discussionAnswerSchema } from "@/lib/validation";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const body = await req.json();
    const parsed = discussionAnswerSchema.parse({ ...body, question_id: id });
    const answer = await createDiscussionAnswer(user, parsed);
    return NextResponse.json({ answer }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
