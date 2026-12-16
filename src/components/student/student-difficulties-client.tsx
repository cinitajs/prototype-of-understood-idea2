"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HelpCircle, Lock, MessageCircleReply, Send } from "lucide-react";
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
import { Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn, DIFFICULTY_LABELS, formatDateTime } from "@/lib/utils";
import type {
  ClassRoom,
  DifficultyReport,
  DifficultyType,
  Lesson,
} from "@/types/domain";

const DIFFICULTY_TYPES: Array<{ value: DifficultyType; label: string }> = [
  { value: "main_idea", label: "I didn't understand the main idea" },
  { value: "teacher_example", label: "I didn't understand the teacher's example" },
  { value: "partial_understanding", label: "I only understood part of the lesson" },
  { value: "cannot_apply_rule", label: "I cannot apply the rule" },
  { value: "need_more_examples", label: "I need more examples" },
];

export function StudentDifficultiesClient({
  classes,
  lessons,
  initialReports,
}: {
  classes: ClassRoom[];
  lessons: Lesson[];
  initialReports: DifficultyReport[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialLessonId = searchParams.get("lessonId") || "";
  const matchedLesson = lessons.find((l) => l.id === initialLessonId);

  const [reports, setReports] = useState(initialReports);
  const [selectedClassId, setSelectedClassId] = useState(
    matchedLesson?.class_id || classes[0]?.id || ""
  );
  const [selectedLessonId, setSelectedLessonId] = useState(
    matchedLesson?.id || ""
  );
  const [difficultyType, setDifficultyType] =
    useState<DifficultyType>("cannot_apply_rule");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredLessons = useMemo(() => {
    if (!selectedClassId) return lessons;
    return lessons.filter((l) => l.class_id === selectedClassId);
  }, [lessons, selectedClassId]);

  const effectiveLessonId =
    selectedLessonId && filteredLessons.some((l) => l.id === selectedLessonId)
      ? selectedLessonId
      : filteredLessons[0]?.id || "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveLessonId) {
      toast.error("Please select a lesson first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/difficulties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: effectiveLessonId,
          difficulty_type: difficultyType,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit report.");

      setReports((prev) => [data.report, ...prev]);
      setDescription("");
      toast.success("Difficulty report sent privately to your teacher.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          I Don&apos;t Understand
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Let your teacher know exactly where you got stuck so they can help you.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-[#D97706]" />
              Report a lesson difficulty
            </CardTitle>
            <CardDescription className="flex items-start gap-2 pt-1">
              <Lock className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <span>
                Your identity is hidden from classmates. Your teacher can see
                your name to provide personalized support.
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Join a class with published lessons before submitting a report.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="diff-class">1. Select class</Label>
                    <Select
                      id="diff-class"
                      value={selectedClassId}
                      onChange={(e) => {
                        setSelectedClassId(e.target.value);
                        setSelectedLessonId("");
                      }}
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="diff-lesson">2. Select lesson</Label>
                    <Select
                      id="diff-lesson"
                      value={effectiveLessonId}
                      onChange={(e) => setSelectedLessonId(e.target.value)}
                    >
                      {filteredLessons.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>3. What part felt unclear?</Label>
                  <div className="space-y-2">
                    {DIFFICULTY_TYPES.map((dt) => (
                      <button
                        key={dt.value}
                        type="button"
                        onClick={() => setDifficultyType(dt.value)}
                        className={cn(
                          "w-full rounded-xl border px-3.5 py-2.5 text-start text-sm font-medium transition-colors cursor-pointer",
                          difficultyType === dt.value
                            ? "border-[#4338CA] bg-[#E3DFFF]/50 text-[#1F00A4] font-semibold"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {dt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="diff-desc">
                    4. Optional question or note for your teacher
                  </Label>
                  <Textarea
                    id="diff-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell your teacher which example or rule confused you..."
                  />
                </div>

                <Button type="submit" disabled={submitting} className="w-full">
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending report..." : "Report a difficulty"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Your Submitted Reports ({reports.length})</CardTitle>
            <CardDescription>
              Track review status and read your teacher&apos;s personal responses.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {reports.length === 0 ? (
              <p className="text-sm text-[#64748B] py-6 text-center">
                You haven&apos;t submitted any difficulty reports yet.
              </p>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="neutral">{rep.lesson_title}</Badge>
                      <span className="text-xs text-[#64748B]">
                        {formatDateTime(rep.created_at)}
                      </span>
                    </div>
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
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {DIFFICULTY_LABELS[rep.difficulty_type] || rep.difficulty_type}
                  </p>
                  {rep.description && (
                    <p className="text-xs text-[#475569]">{rep.description}</p>
                  )}
                  {rep.teacher_response && (
                    <div className="rounded-lg bg-white border border-[#14B8A6]/40 p-3 space-y-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                        <MessageCircleReply className="h-3.5 w-3.5" />
                        Teacher response
                      </span>
                      <p className="text-xs text-[#0F172A]">
                        {rep.teacher_response}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
