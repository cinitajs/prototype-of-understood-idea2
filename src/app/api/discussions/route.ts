import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createDiscussionQuestion,
  listDiscussions,
} from "@/lib/backend/student-services";
import { discussionQuestionSchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const user = await requireApiProfile();
    const url = new URL(req.url);
    const questions = await listDiscussions(user, {
      lessonId: url.searchParams.get("lessonId") || undefined,
      search: url.searchParams.get("search") || undefined,
    });
    return NextResponse.json({ questions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiProfile();
    const body = await req.json();
    const parsed = discussionQuestionSchema.parse(body);
    const question = await createDiscussionQuestion(user, parsed);
    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
