import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

export async function GET(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const url = new URL(req.url);
    const data = await getTeacherAnalyticsData(teacher, {
      classId: url.searchParams.get("classId") || undefined,
      lessonId: url.searchParams.get("lessonId") || undefined,
      studentId: url.searchParams.get("studentId") || undefined,
      fromDate: url.searchParams.get("fromDate") || undefined,
      toDate: url.searchParams.get("toDate") || undefined,
    });
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
