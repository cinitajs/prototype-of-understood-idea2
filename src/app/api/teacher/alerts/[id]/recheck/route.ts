import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { recheckAlertProgress } from "@/lib/backend/teacher-services";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const teacher = await requireApiProfile("teacher");
    const { id } = await params;
    const result = await recheckAlertProgress(teacher, id);
    return NextResponse.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}
