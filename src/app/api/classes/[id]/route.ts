import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  deleteClassRoom,
  getClassDetailForUser,
  updateClassRoom,
} from "@/lib/backend/classes-service";
import { listLessonsForClass } from "@/lib/backend/lessons-quizzes-service";
import { classSchema } from "@/lib/validation";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiProfile();
    const { id } = await params;
    const detail = await getClassDetailForUser(user, id);
    const lessons = await listLessonsForClass(user, id);
    return NextResponse.json({ ...detail, lessons });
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
    const partial = classSchema.partial().parse(body);
    const updated = await updateClassRoom(teacher.id, id, {
      ...partial,
      is_archived: typeof body.is_archived === "boolean" ? body.is_archived : undefined,
      regenerate_code: Boolean(body.regenerate_code),
    });
    return NextResponse.json({ classroom: updated });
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
    await deleteClassRoom(teacher.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
