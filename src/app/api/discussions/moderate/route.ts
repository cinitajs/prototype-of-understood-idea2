import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { moderateDiscussionItem } from "@/lib/backend/student-services";

export async function PATCH(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const body = await req.json();
    await moderateDiscussionItem(teacher, {
      targetType: body.targetType === "question" ? "question" : "answer",
      targetId: String(body.targetId || ""),
      isHighlighted:
        typeof body.isHighlighted === "boolean" ? body.isHighlighted : undefined,
      isModerated:
        typeof body.isModerated === "boolean" ? body.isModerated : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
