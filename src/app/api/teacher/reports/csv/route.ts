import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireApiProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

function csvCell(value: unknown): string {
  const str = String(value ?? "");
  // Prevent CSV formula injection and escape quotes
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(req: Request) {
  try {
    const teacher = await requireApiProfile("teacher");
    const url = new URL(req.url);
    const classId = url.searchParams.get("classId") || undefined;
    const lessonId = url.searchParams.get("lessonId") || undefined;
    const data = await getTeacherAnalyticsData(teacher, { classId, lessonId });

    const lines: string[] = [];
    lines.push("UNDERSTOOD Class Analytics Report");
    lines.push(`Generated At,${csvCell(new Date().toISOString())}`);
    lines.push(`Total Classes,${data.summary.totalClasses}`);
    lines.push(`Total Students,${data.summary.totalStudents}`);
    lines.push(`Quiz Participation (%),${data.summary.quizParticipationPct}`);
    lines.push(`Average Quiz Score (%),${data.summary.avgQuizPercentage}`);
    lines.push(`Active Learning Alerts,${data.alerts.filter((a) => a.status === "active").length}`);
    lines.push("");
    lines.push(
      [
        "Student Name",
        "Student ID",
        "Quiz Attempts",
        "Average Quiz Score (%)",
        "Latest Self-Assessment",
        "Difficulty Reports",
        "Discussion Questions",
        "Active Alerts",
      ]
        .map(csvCell)
        .join(",")
    );

    for (const s of data.studentRollups) {
      lines.push(
        [
          s.full_name,
          s.student_identifier ?? "",
          s.attemptCount,
          s.avgScore !== null ? `${s.avgScore}%` : "N/A",
          s.latestUnderstanding ?? "None",
          s.reportCount,
          s.questionCount,
          s.activeAlertCount,
        ]
          .map(csvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(
      ["Alert Title", "Student", "Lesson", "Severity", "Status", "Evidence Summary", "Recommendation"]
        .map(csvCell)
        .join(",")
    );

    for (const a of data.alerts) {
      lines.push(
        [
          a.title,
          a.student_name ?? "",
          a.lesson_title ?? "",
          a.severity,
          a.status,
          a.evidence.map((e) => `${e.label}: ${e.detail}`).join(" | "),
          a.recommendation,
        ]
          .map(csvCell)
          .join(",")
      );
    }

    const csvBody = lines.join("\r\n");
    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="understood-class-report.csv"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
