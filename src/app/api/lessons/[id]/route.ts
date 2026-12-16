import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  deleteLesson,
  getLessonDetail,
  updateLesson,
} from "@/lib/backend/lessons-quizzes-service";
import { lessonSchema } from "@/lib/validation";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const detail = await getLessonDetail(user, id);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id } = await params;
    const body = await req.json();
    const parsed = lessonSchema.partial().parse(body);
    const lesson = await updateLesson(teacher.id, id, parsed);
    return NextResponse.json({ lesson });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id } = await params;
    await deleteLesson(teacher.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
