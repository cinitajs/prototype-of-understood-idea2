"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Sparkles,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { StatCard } from "@/components/ui/stat-card";
import { UNDERSTANDING_LABELS, formatDate } from "@/lib/utils";
import type { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

type AnalyticsPayload = Awaited<ReturnType<typeof getTeacherAnalyticsData>>;

export function TeacherDashboardClient({
  initialData,
  teacherName,
}: {
  initialData: AnalyticsPayload;
  teacherName: string;
}) {
  const [data, setData] = useState<AnalyticsPayload>(initialData);
  const [classId, setClassId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [loading, setLoading] = useState(false);

  const availableLessons = useMemo(() => {
    if (!classId) return initialData.lessons;
    return initialData.lessons.filter((l) => l.class_id === classId);
  }, [classId, initialData.lessons]);

  async function applyFilters(nextClassId: string, nextLessonId: string) {
    setClassId(nextClassId);
    setLessonId(nextLessonId);
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (nextClassId) qs.set("classId", nextClassId);
      if (nextLessonId) qs.set("lessonId", nextLessonId);
      const res = await fetch(`/api/teacher/analytics?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  const understandingChartData = [
    { label: "Complete", count: data.understandingCounts.complete },
    { label: "Mostly", count: data.understandingCounts.mostly },
    { label: "A little", count: data.understandingCounts.little },
    { label: "Don't understand", count: data.understandingCounts.none },
  ];

  const activeAlerts = data.alerts.filter((a) => a.status === "active");

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Teacher Overview — {teacherName}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Real-time comprehension signals calculated from your classes, quizzes,
            and student interactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            aria-label="Filter by class"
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
            aria-label="Filter by lesson"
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

          <Button asChild>
            <Link href="/teacher/classes">
              Manage classes
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {loading && (
        <p className="text-xs font-medium text-[#4338CA]">
          Refreshing statistics from database...
        </p>
      )}

      {/* Required Teacher Dashboard Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Classes"
          value={data.summary.totalClasses}
          helper="Active classrooms"
          icon={BookOpen}
          tone="indigo"
        />
        <StatCard
          label="Total Students"
          value={data.summary.totalStudents}
          helper={`${data.summary.publishedLessons} published lessons`}
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Quiz Participation"
          value={`${data.summary.quizParticipationPct}%`}
          helper={`${data.summary.totalAttempts} total attempts`}
          icon={ClipboardCheck}
          tone="teal"
        />
        <StatCard
          label="Avg Quiz Score"
          value={`${data.summary.avgQuizPercentage}%`}
          helper="Across submitted attempts"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Students Needing Support"
          value={data.summary.studentsNeedingSupportCount}
          helper={`${activeAlerts.length} active learning alerts`}
          icon={AlertTriangle}
          tone={data.summary.studentsNeedingSupportCount > 0 ? "amber" : "green"}
        />
      </div>

      {/* Action Queues */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/teacher/students" className="group">
          <Card className="transition-colors group-hover:border-[#D97706]">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">
                  Pending Difficulty Reports
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {data.summary.pendingReportsCount}
                </p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                <HelpCircle className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/teacher/explanations" className="group">
          <Card className="transition-colors group-hover:border-[#14B8A6]">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">
                  Pending Peer Explanations
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {data.summary.pendingExplanationsCount}
                </p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center">
                <Sparkles className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>

        <Link href="/teacher/discussions" className="group">
          <Card className="transition-colors group-hover:border-[#3B82F6]">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#64748B]">
                  Recent Class Questions
                </p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">
                  {data.summary.recentQuestionsCount}
                </p>
              </div>
              <span className="h-10 w-10 rounded-xl bg-[#D8E2FF] text-[#3B82F6] flex items-center justify-center">
                <MessageSquare className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Four Teacher Services Quick Strip */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/teacher/students">
          <Card className="h-full hover:border-[#4338CA] transition-colors">
            <CardHeader className="pb-3">
              <Users className="h-5 w-5 text-[#4338CA] mb-1" />
              <CardTitle className="text-base">Understand Your Students</CardTitle>
              <CardDescription>
                Inspect quiz vs. self-assessment gaps and learning alerts.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/teacher/teaching">
          <Card className="h-full hover:border-[#4338CA] transition-colors">
            <CardHeader className="pb-3">
              <BarChart3 className="h-5 w-5 text-[#3B82F6] mb-1" />
              <CardTitle className="text-base">Review Your Teaching</CardTitle>
              <CardDescription>
                Anonymous clarity, speed, and learning method feedback.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/teacher/alternatives">
          <Card className="h-full hover:border-[#4338CA] transition-colors">
            <CardHeader className="pb-3">
              <Lightbulb className="h-5 w-5 text-[#14B8A6] mb-1" />
              <CardTitle className="text-base">Alternative Explanations</CardTitle>
              <CardDescription>
                Publish extra worked examples, media, and exercises.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/teacher/reports">
          <Card className="h-full hover:border-[#4338CA] transition-colors">
            <CardHeader className="pb-3">
              <FileSpreadsheet className="h-5 w-5 text-[#4338CA] mb-1" />
              <CardTitle className="text-base">Class Reports</CardTitle>
              <CardDescription>
                Export CSV reports and printable summaries.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>

      {/* Charts + Active Alerts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Self-Reported Understanding Distribution</CardTitle>
            <CardDescription>
              How students rated their comprehension across selected lessons.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={understandingChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4338CA" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Active Learning Alerts</CardTitle>
              <CardDescription>
                Multi-indicator recommendations (not formal diagnoses).
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/teacher/students">Review all</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {activeAlerts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#64748B]">
                No active learning alerts for the current filter.
              </div>
            ) : (
              activeAlerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#0F172A]">
                      {alert.student_name} — {alert.lesson_title}
                    </span>
                    <Badge
                      variant={
                        alert.severity === "high"
                          ? "error"
                          : alert.severity === "medium"
                          ? "warning"
                          : "neutral"
                      }
                    >
                      {alert.severity} priority
                    </Badge>
                  </div>
                  <p className="text-xs font-medium text-[#475569]">
                    {alert.title}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {alert.evidence.slice(0, 3).map((ev) => (
                      <Badge key={ev.ruleId} variant="neutral">
                        {ev.label} ({ev.count})
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#64748B]">
                      Updated {formatDate(alert.updated_at)}
                    </span>
                    <Link
                      href={`/teacher/students?student=${alert.student_id}`}
                      className="text-xs font-semibold text-[#4338CA] hover:underline"
                    >
                      Inspect student evidence
                    </Link>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Self-Assessments & Mistakes */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Repeatedly Missed Concepts</CardTitle>
            <CardDescription>
              Concepts where quiz answers most frequently missed the mark.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.mistakesByConcept.length === 0 ? (
              <p className="text-sm text-[#64748B]">No quiz answer data yet.</p>
            ) : (
              data.mistakesByConcept.slice(0, 5).map((item) => {
                const missPct = Math.round((item.incorrect / item.total) * 100);
                return (
                  <div
                    key={item.concept}
                    className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3.5 py-2.5"
                  >
                    <span className="text-sm font-medium text-[#0F172A]">
                      {item.concept.replaceAll("_", " ")}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-[#DC2626]">
                      {item.incorrect}/{item.total} missed ({missPct}%)
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Latest Student Understanding Checks</CardTitle>
            <CardDescription>
              Self-reported confidence before or after quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.understandingChecks.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No understanding checks submitted yet.
              </p>
            ) : (
              data.understandingChecks.slice(0, 5).map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {u.student_name}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {u.lesson_title}
                    </p>
                  </div>
                  <Badge
                    variant={
                      u.understanding_level === "complete"
                        ? "success"
                        : u.understanding_level === "mostly"
                        ? "teal"
                        : u.understanding_level === "little"
                        ? "warning"
                        : "error"
                    }
                  >
                    {UNDERSTANDING_LABELS[u.understanding_level]}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
