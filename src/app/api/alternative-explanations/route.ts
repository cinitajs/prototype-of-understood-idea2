import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createAlternativeExplanation,
  listAlternativeExplanations,
} from "@/lib/backend/teacher-services";
import { alternativeExplanationSchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const user = await requireApiProfile();
    const url = new URL(req.url);
    const items = await listAlternativeExplanations(user, {
      lessonId: url.searchParams.get("lessonId") || undefined,
      classId: url.searchParams.get("classId") || undefined,
    });
    return NextResponse.json({ alternativeExplanations: items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const body = await req.json();
    const parsed = alternativeExplanationSchema.parse(body);
    const item = await createAlternativeExplanation(teacher, parsed);
    return NextResponse.json({ alternativeExplanation: item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
