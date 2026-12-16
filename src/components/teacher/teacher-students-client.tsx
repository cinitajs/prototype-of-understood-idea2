"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  HelpCircle,
  MessageCircleReply,
  RefreshCw,
  ShieldCheck,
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
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DIFFICULTY_LABELS,
  formatDateTime,
  UNDERSTANDING_LABELS,
} from "@/lib/utils";
import type { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";
import type { DifficultyReport, LearningAlert } from "@/types/domain";

type AnalyticsData = Awaited<ReturnType<typeof getTeacherAnalyticsData>>;

export function TeacherStudentsClient({
  initialData,
}: {
  initialData: AnalyticsData;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<AnalyticsData>(initialData);

  const [classId, setClassId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [studentId, setStudentId] = useState(searchParams.get("student") || "");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);

  // Alert intervention modal
  const [activeAlertModal, setActiveAlertModal] = useState<LearningAlert | null>(
    null
  );
  const [interventionNotes, setInterventionNotes] = useState("");

  // Difficulty response modal
  const [activeReportModal, setActiveReportModal] =
    useState<DifficultyReport | null>(null);
  const [reportResponse, setReportResponse] = useState("");
  const [reportStatus, setReportStatus] = useState<
    "pending" | "reviewed" | "resolved"
  >("resolved");

  // Detailed student drawer/modal
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    searchParams.get("student") || null
  );

  const availableLessons = useMemo(() => {
    if (!classId) return initialData.lessons;
    return initialData.lessons.filter((l) => l.class_id === classId);
  }, [classId, initialData.lessons]);

  async function refreshAnalytics(overrides?: {
    classId?: string;
    lessonId?: string;
    studentId?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const nextClass = overrides?.classId ?? classId;
    const nextLesson = overrides?.lessonId ?? lessonId;
    const nextStudent = overrides?.studentId ?? studentId;
    const nextFrom = overrides?.fromDate ?? fromDate;
    const nextTo = overrides?.toDate ?? toDate;

    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (nextClass) qs.set("classId", nextClass);
      if (nextLesson) qs.set("lessonId", nextLesson);
      if (nextStudent) qs.set("studentId", nextStudent);
      if (nextFrom) qs.set("fromDate", nextFrom);
      if (nextTo) qs.set("toDate", nextTo);

      const res = await fetch(`/api/teacher/analytics?${qs.toString()}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAlertAction(
    alertId: string,
    status: "active" | "reviewed" | "dismissed" | "resolved",
    notes?: string
  ) {
    const res = await fetch(`/api/teacher/alerts/${alertId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        teacher_intervention_notes: notes,
      }),
    });
    if (!res.ok) {
      toast.error("Could not update alert.");
      return;
    }
    toast.success(`Alert marked as ${status}.`);
    setActiveAlertModal(null);
    setInterventionNotes("");
    await refreshAnalytics();
    router.refresh();
  }

  async function handleRecheckProgress(alertId: string) {
    const res = await fetch(`/api/teacher/alerts/${alertId}/recheck`, {
      method: "POST",
    });
    if (!res.ok) {
      toast.error("Could not recheck progress.");
      return;
    }
    toast.success("Rule engine re-evaluated latest student activity.");
    await refreshAnalytics();
  }

  async function handleRespondReport(e: React.FormEvent) {
    e.preventDefault();
    if (!activeReportModal) return;
    const res = await fetch(`/api/difficulties/${activeReportModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: reportStatus,
        teacher_response: reportResponse,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not send response.");
      return;
    }
    toast.success("Response sent to student.");
    setActiveReportModal(null);
    setReportResponse("");
    await refreshAnalytics();
  }

  const focusedStudent = useMemo(
    () => data.studentRollups.find((s) => s.id === selectedStudentId) || null,
    [data.studentRollups, selectedStudentId]
  );

  const quizChartData = data.studentRollups
    .filter((s) => s.avgScore !== null)
    .map((s) => ({
      name: s.full_name.split(" ")[0],
      score: s.avgScore ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Understand Your Students
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Examine quiz results, understanding self-assessments, difficulty
          reports, and transparent rule-based learning alerts.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Class</Label>
            <Select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setLessonId("");
                refreshAnalytics({ classId: e.target.value, lessonId: "" });
              }}
            >
              <option value="">All classes</option>
              {initialData.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Lesson</Label>
            <Select
              value={lessonId}
              onChange={(e) => {
                setLessonId(e.target.value);
                refreshAnalytics({ lessonId: e.target.value });
              }}
            >
              <option value="">All lessons</option>
              {availableLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Student</Label>
            <Select
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                refreshAnalytics({ studentId: e.target.value });
              }}
            >
              <option value="">All students</option>
              {initialData.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">From date</Label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                refreshAnalytics({ fromDate: e.target.value });
              }}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To date</Label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                refreshAnalytics({ toDate: e.target.value });
              }}
            />
          </div>
        </CardContent>
      </Card>

      {loading && (
        <p className="text-xs font-medium text-[#4338CA]">
          Updating student analytics...
        </p>
      )}

      <Tabs defaultValue="alerts">
        <TabsList>
          <TabsTrigger value="alerts">
            Learning Alerts ({data.alerts.length})
          </TabsTrigger>
          <TabsTrigger value="students">
            Student Evidence ({data.studentRollups.length})
          </TabsTrigger>
          <TabsTrigger value="reports">
            Difficulty Reports ({data.difficultyReports.length})
          </TabsTrigger>
          <TabsTrigger value="performance">
            Performance & Mistakes
          </TabsTrigger>
        </TabsList>

        {/* Rule-Based Learning Alerts */}
        <TabsContent value="alerts" className="space-y-4">
          <div className="rounded-xl border border-[#D8E2FF] bg-[#F8FAFC] p-3.5 text-xs text-[#002E6A] flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#4338CA] shrink-0 mt-0.5" />
            <span>
              <strong>Transparent Rule Engine:</strong> Alerts are supportive
              recommendations based on multiple converging indicators (repeated
              mistakes across attempts, confidence-vs-quiz mismatches, difficulty
              reports, and repeated questions) — never formal diagnoses.
            </span>
          </div>

          {data.alerts.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#64748B]">
                No learning alerts match your current filters.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {data.alerts.map((alert) => (
                <Card key={alert.id}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant={
                              alert.severity === "high"
                                ? "error"
                                : alert.severity === "medium"
                                ? "warning"
                                : "neutral"
                            }
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {alert.severity} priority
                          </Badge>
                          <Badge
                            variant={
                              alert.status === "active"
                                ? "default"
                                : alert.status === "resolved"
                                ? "success"
                                : "neutral"
                            }
                          >
                            Status: {alert.status}
                          </Badge>
                          <span className="text-xs text-[#64748B]">
                            {alert.class_name} · {alert.lesson_title}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#0F172A] pt-1">
                          {alert.title} — {alert.student_name}
                        </h3>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedStudentId(alert.student_id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect student
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                        Why this alert was generated (Rule Evidence)
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {alert.evidence.map((ev) => (
                          <div
                            key={ev.ruleId}
                            className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1"
                          >
                            <span className="font-semibold text-[#4338CA] block">
                              {ev.label}
                            </span>
                            <span className="text-[#334155] block">
                              {ev.detail}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#E3DFFF]/40 border border-[#E3DFFF] p-3.5 text-xs text-[#1F00A4] space-y-1">
                      <span className="font-semibold block">
                        Suggested Teaching Intervention
                      </span>
                      <p>{alert.recommendation}</p>
                    </div>

                    {alert.teacher_intervention_notes && (
                      <div className="rounded-lg bg-[#D1FAE5]/50 border border-[#A7F3D0] p-3 text-xs text-[#064E3B]">
                        <strong>Recorded intervention:</strong>{" "}
                        {alert.teacher_intervention_notes}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => {
                          setActiveAlertModal(alert);
                          setInterventionNotes(
                            alert.teacher_intervention_notes || ""
                          );
                        }}
                      >
                        Record intervention
                      </Button>
                      {alert.status === "active" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAlertAction(alert.id, "reviewed")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark reviewed
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRecheckProgress(alert.id)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Recheck progress
                      </Button>
                      {alert.status !== "dismissed" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAlertAction(alert.id, "dismissed")}
                        >
                          Dismiss
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Student Rollups Table + Evidence Detail */}
        <TabsContent value="students" className="space-y-5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Quiz Attempts</TableHead>
                <TableHead>Avg Score</TableHead>
                <TableHead>Self-Assessment</TableHead>
                <TableHead>Reports</TableHead>
                <TableHead>Questions</TableHead>
                <TableHead>Alerts</TableHead>
                <TableHead className="text-end">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.studentRollups.map((stu) => (
                <TableRow key={stu.id}>
                  <TableCell>
                    <div className="font-semibold text-[#0F172A]">
                      {stu.full_name}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {stu.student_identifier || stu.email}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {stu.attemptCount}
                  </TableCell>
                  <TableCell className="tabular-nums font-semibold">
                    {stu.avgScore !== null ? `${stu.avgScore}%` : "—"}
                  </TableCell>
                  <TableCell>
                    {stu.latestUnderstanding ? (
                      <Badge variant="neutral">
                        {UNDERSTANDING_LABELS[stu.latestUnderstanding]}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">{stu.reportCount}</TableCell>
                  <TableCell className="tabular-nums">
                    {stu.questionCount}
                  </TableCell>
                  <TableCell>
                    {stu.activeAlertCount > 0 ? (
                      <Badge variant="warning" className="tabular-nums">
                        {stu.activeAlertCount} active
                      </Badge>
                    ) : (
                      <Badge variant="success">Clear</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedStudentId(stu.id)}
                    >
                      View evidence
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {focusedStudent && (
            <Card className="border-[#4338CA]/40">
              <CardHeader className="bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-row items-center justify-between">
                <div>
                  <CardTitle>
                    Student Evidence Profile: {focusedStudent.full_name}
                  </CardTitle>
                  <CardDescription>
                    Combined quiz history, self-assessments, difficulty reports,
                    and questions.
                  </CardDescription>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedStudentId(null)}
                >
                  Close
                </Button>
              </CardHeader>
              <CardContent className="p-5 grid md:grid-cols-2 gap-5">
                <div className="space-y-2.5">
                  <h4 className="font-semibold text-sm text-[#0F172A]">
                    Quiz Attempts ({focusedStudent.attempts.length})
                  </h4>
                  {focusedStudent.attempts.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-[#E2E8F0] p-3 text-xs space-y-1"
                    >
                      <div className="flex justify-between font-semibold">
                        <span>{a.quiz_title}</span>
                        <span className="tabular-nums">
                          {a.score}/{a.total_points} ({Math.round(a.percentage)}%)
                        </span>
                      </div>
                      <p className="text-[#64748B]">
                        {formatDateTime(a.submitted_at)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <h4 className="font-semibold text-sm text-[#0F172A]">
                    Difficulty Reports & Questions
                  </h4>
                  {focusedStudent.difficultyReports.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7]/40 p-3 text-xs space-y-1"
                    >
                      <span className="font-semibold text-[#78350F] block">
                        {DIFFICULTY_LABELS[r.difficulty_type]}
                      </span>
                      {r.description && <p>{r.description}</p>}
                    </div>
                  ))}
                  {focusedStudent.discussionQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs space-y-1"
                    >
                      <span className="font-semibold text-[#0F172A] block">
                        Question: {q.title}
                      </span>
                      <p className="text-[#475569]">{q.content}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Difficulty Reports Queue */}
        <TabsContent value="reports" className="space-y-3">
          {data.difficultyReports.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#64748B]">
                No difficulty reports submitted yet.
              </CardContent>
            </Card>
          ) : (
            data.difficultyReports.map((rep) => (
              <Card key={rep.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="default">{rep.student_name}</Badge>
                      <Badge variant="neutral">{rep.lesson_title}</Badge>
                      <Badge
                        variant={
                          rep.status === "resolved"
                            ? "success"
                            : rep.status === "reviewed"
                            ? "teal"
                            : "warning"
                        }
                      >
                        {rep.status}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <HelpCircle className="h-4 w-4 text-[#D97706]" />
                      {DIFFICULTY_LABELS[rep.difficulty_type] || rep.difficulty_type}
                    </p>
                    {rep.description && (
                      <p className="text-sm text-[#475569]">{rep.description}</p>
                    )}
                    {rep.teacher_response && (
                      <p className="text-xs text-[#064E3B] bg-[#D1FAE5]/60 rounded-lg px-3 py-2">
                        <strong>Your response:</strong> {rep.teacher_response}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveReportModal(rep as DifficultyReport);
                      setReportResponse(rep.teacher_response || "");
                      setReportStatus(
                        (rep.status as "pending" | "reviewed" | "resolved") ||
                          "resolved"
                      );
                    }}
                  >
                    <MessageCircleReply className="h-3.5 w-3.5" />
                    Respond
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Performance & Repeated Mistakes */}
        <TabsContent value="performance" className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Average Quiz Performance by Student</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quizChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>Repeatedly Misunderstood Concepts</CardTitle>
              <CardDescription>
                Ranked by number of incorrect quiz answers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {data.mistakesByConcept.map((m) => (
                <div
                  key={m.concept}
                  className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-[#0F172A]">
                    {m.concept.replaceAll("_", " ")}
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-[#DC2626]">
                    {m.incorrect} incorrect of {m.total}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Intervention Modal */}
      <Dialog
        open={Boolean(activeAlertModal)}
        onOpenChange={(o) => !o && setActiveAlertModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record teaching intervention</DialogTitle>
            <DialogDescription>
              Log how you supported {activeAlertModal?.student_name} for{" "}
              {activeAlertModal?.lesson_title}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="int-notes">Intervention notes</Label>
              <Textarea
                id="int-notes"
                rows={4}
                value={interventionNotes}
                onChange={(e) => setInterventionNotes(e.target.value)}
                placeholder="e.g. Shared visual rule table and assigned 3 extra examples during office hours..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setActiveAlertModal(null)}
              >
                Cancel
              </Button>
              <Button
                onClick={() =>
                  activeAlertModal &&
                  handleAlertAction(
                    activeAlertModal.id,
                    "resolved",
                    interventionNotes
                  )
                }
              >
                Save & mark resolved
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Difficulty Response Modal */}
      <Dialog
        open={Boolean(activeReportModal)}
        onOpenChange={(o) => !o && setActiveReportModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Respond to {activeReportModal?.student_name}</DialogTitle>
            <DialogDescription>
              Send supportive guidance directly to the student&apos;s report view.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRespondReport} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={reportStatus}
                onChange={(e) =>
                  setReportStatus(
                    e.target.value as "pending" | "reviewed" | "resolved"
                  )
                }
              >
                <option value="reviewed">Reviewed</option>
                <option value="resolved">Resolved</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rep-reply">Helpful response</Label>
              <Textarea
                id="rep-reply"
                rows={4}
                value={reportResponse}
                onChange={(e) => setReportResponse(e.target.value)}
                placeholder="Explain the step clearly or point them to your alternative explanation..."
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveReportModal(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Send response</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
