"use client";

import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UNDERSTANDING_LABELS } from "@/lib/utils";
import type { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

type AnalyticsData = Awaited<ReturnType<typeof getTeacherAnalyticsData>>;

export function TeacherReportsClient({
  initialData,
  teacherName,
}: {
  initialData: AnalyticsData;
  teacherName: string;
}) {
  const [data, setData] = useState(initialData);
  const [classId, setClassId] = useState("");
  const [lessonId, setLessonId] = useState("");

  const availableLessons = useMemo(() => {
    if (!classId) return initialData.lessons;
    return initialData.lessons.filter((l) => l.class_id === classId);
  }, [classId, initialData.lessons]);

  async function applyFilters(nextClass: string, nextLesson: string) {
    setClassId(nextClass);
    setLessonId(nextLesson);
    const qs = new URLSearchParams();
    if (nextClass) qs.set("classId", nextClass);
    if (nextLesson) qs.set("lessonId", nextLesson);
    const res = await fetch(`/api/teacher/analytics?${qs.toString()}`);
    if (res.ok) setData(await res.json());
  }

  const csvUrl = `/api/teacher/reports/csv?${new URLSearchParams({
    ...(classId ? { classId } : {}),
    ...(lessonId ? { lessonId } : {}),
  }).toString()}`;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Class Reports
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Comprehensive educational report calculated from real platform
            activity. Export to CSV or print cleanly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Filter report by class"
            value={classId}
            onChange={(e) => applyFilters(e.target.value, "")}
            className="w-48"
          >
            <option value="">All classes</option>
            {initialData.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter report by lesson"
            value={lessonId}
            onChange={(e) => applyFilters(classId, e.target.value)}
            className="w-48"
          >
            <option value="">All lessons</option>
            {availableLessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </Select>

          <Button variant="outline" asChild>
            <a href={csvUrl} download>
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>

          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print report
          </Button>
        </div>
      </div>

      {/* Printable Report Body */}
      <Card className="print-container">
        <CardHeader className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-xl">
                UNDERSTOOD Educational Class Report
              </CardTitle>
              <CardDescription>
                Prepared for {teacherName} · {data.classes.length} class(es) ·{" "}
                {data.summary.totalStudents} active student(s)
              </CardDescription>
            </div>
            <Badge variant="default">Live Platform Data</Badge>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {/* Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#E2E8F0] p-3.5">
              <span className="text-xs text-[#64748B] block">
                Quiz Participation
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">
                {data.summary.quizParticipationPct}%
              </span>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] p-3.5">
              <span className="text-xs text-[#64748B] block">
                Average Quiz Score
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">
                {data.summary.avgQuizPercentage}%
              </span>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] p-3.5">
              <span className="text-xs text-[#64748B] block">
                Difficulty Reports
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">
                {data.difficultyReports.length}
              </span>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] p-3.5">
              <span className="text-xs text-[#64748B] block">
                Feedback Submissions
              </span>
              <span className="font-display text-2xl font-bold tabular-nums">
                {data.feedbackSummary.totalResponses}
              </span>
            </div>
          </div>

          {/* Student Participation & Quiz Performance */}
          <div className="space-y-2.5">
            <h3 className="font-display text-base font-semibold">
              Student Participation & Comprehension Summary
            </h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Avg Score</TableHead>
                  <TableHead>Understanding Self-Check</TableHead>
                  <TableHead>Reports</TableHead>
                  <TableHead>Questions</TableHead>
                  <TableHead>Active Alerts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.studentRollups.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell className="tabular-nums">{s.attemptCount}</TableCell>
                    <TableCell className="tabular-nums font-semibold">
                      {s.avgScore !== null ? `${s.avgScore}%` : "—"}
                    </TableCell>
                    <TableCell>
                      {s.latestUnderstanding
                        ? UNDERSTANDING_LABELS[s.latestUnderstanding]
                        : "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">{s.reportCount}</TableCell>
                    <TableCell className="tabular-nums">{s.questionCount}</TableCell>
                    <TableCell className="tabular-nums">
                      {s.activeAlertCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Recurring Difficulties & Feedback Summary */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <h4 className="font-semibold text-sm">
                Recurring Concept Difficulties
              </h4>
              {data.mistakesByConcept.length === 0 ? (
                <p className="text-xs text-[#64748B]">No mistakes recorded.</p>
              ) : (
                data.mistakesByConcept.slice(0, 5).map((m) => (
                  <div
                    key={m.concept}
                    className="flex justify-between text-xs py-1 border-b border-[#F1F5F9] last:border-0"
                  >
                    <span>{m.concept.replaceAll("_", " ")}</span>
                    <span className="font-semibold tabular-nums text-[#DC2626]">
                      {m.incorrect}/{m.total} missed
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
              <h4 className="font-semibold text-sm">
                Teaching Feedback Summary (Anonymous)
              </h4>
              <div className="text-xs space-y-1 text-[#334155]">
                <p>
                  Very clear / Clear:{" "}
                  <strong className="tabular-nums">
                    {data.feedbackSummary.clarityCounts.very_clear +
                      data.feedbackSummary.clarityCounts.clear}
                  </strong>
                </p>
                <p>
                  A little difficult / Difficult:{" "}
                  <strong className="tabular-nums">
                    {data.feedbackSummary.clarityCounts.a_little_difficult +
                      data.feedbackSummary.clarityCounts.difficult}
                  </strong>
                </p>
                <p>
                  Top requested aid:{" "}
                  <strong>
                    Additional examples (
                    {data.feedbackSummary.methodCounts.additional_examples}), More
                    exercises ({data.feedbackSummary.methodCounts.more_exercises})
                  </strong>
                </p>
              </div>
            </div>
          </div>

          {/* Learning Alerts & Suggested Teaching Interventions */}
          <div className="space-y-2.5">
            <h3 className="font-display text-base font-semibold">
              Learning Alerts & Suggested Teaching Interventions
            </h3>
            {data.alerts.length === 0 ? (
              <p className="text-sm text-[#64748B]">No alerts recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {data.alerts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#E2E8F0] p-3.5 text-xs space-y-1 bg-[#F8FAFC]"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                      <span>
                        {a.student_name} — {a.title}
                      </span>
                      <Badge variant="neutral">{a.status}</Badge>
                    </div>
                    <p className="text-[#475569]">
                      <strong>Evidence:</strong>{" "}
                      {a.evidence.map((e) => e.detail).join(" ")}
                    </p>
                    <p className="text-[#1F00A4]">
                      <strong>Intervention:</strong> {a.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
