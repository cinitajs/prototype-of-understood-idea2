import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { removeStudentFromClass } from "@/lib/backend/classes-service";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; studentId: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id, studentId } = await params;
    await removeStudentFromClass(teacher.id, id, studentId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
