import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { getQuizForTaking } from "@/lib/backend/lessons-quizzes-service";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const data = await getQuizForTaking(user, id);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
