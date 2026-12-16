import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import {
  createDifficultyReport,
  listDifficultyReports,
} from "@/lib/backend/student-services";
import { difficultyReportSchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const user = await requireApiProfile();
    const url = new URL(req.url);
    const reports = await listDifficultyReports(user, {
      classId: url.searchParams.get("classId") || undefined,
      lessonId: url.searchParams.get("lessonId") || undefined,
    });
    return NextResponse.json({ reports });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const student = await requireApiProfile("student");
    const body = await req.json();
    const parsed = difficultyReportSchema.parse(body);
    const report = await createDifficultyReport(student, parsed);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
