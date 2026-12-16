import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createOrUpdateExplanation,
  listExplanations,
} from "@/lib/backend/student-services";
import { explanationSchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const user = await requireApiProfile();
    const url = new URL(req.url);
    const explanations = await listExplanations(user, {
      lessonId: url.searchParams.get("lessonId") || undefined,
      status: url.searchParams.get("status") || undefined,
    });
    return NextResponse.json({ explanations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const student = await requireApiProfile("student");
    const body = await req.json();
    const parsed = explanationSchema.parse(body);
    const explanation = await createOrUpdateExplanation(student, parsed);
    return NextResponse.json({ explanation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
