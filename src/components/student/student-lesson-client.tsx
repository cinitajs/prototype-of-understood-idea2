"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Mic,
  Paperclip,
  Sparkles,
} from "lucide-react";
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
import { cn, formatDate } from "@/lib/utils";
import type {
  AlternativeExplanation,
  Lesson,
  Quiz,
  UnderstandingLevel,
} from "@/types/domain";

const UNDERSTANDING_OPTIONS: Array<{
  value: UnderstandingLevel;
  label: string;
  tone: string;
}> = [
  {
    value: "complete",
    label: "I understand completely",
    tone: "border-[#059669] bg-[#D1FAE5] text-[#064E3B]",
  },
  {
    value: "mostly",
    label: "I understand most of it",
    tone: "border-[#14B8A6] bg-[#CCFBF1] text-[#003731]",
  },
  {
    value: "little",
    label: "I understand a little",
    tone: "border-[#D97706] bg-[#FEF3C7] text-[#78350F]",
  },
  {
    value: "none",
    label: "I don't understand",
    tone: "border-[#DC2626] bg-[#FEE2E2] text-[#7F1D1D]",
  },
];

export function StudentLessonClient({
  lesson,
  quizzes,
  altExplanations,
}: {
  lesson: Lesson;
  quizzes: Quiz[];
  altExplanations: AlternativeExplanation[];
}) {
  const [selectedLevel, setSelectedLevel] =
    useState<UnderstandingLevel | null>(null);
  const [savingCheck, setSavingCheck] = useState(false);
  const [checkedSaved, setCheckedSaved] = useState(false);
  const [viewedAltIds, setViewedAltIds] = useState<Set<string>>(new Set());

  async function submitUnderstandingCheck(level: UnderstandingLevel) {
    setSelectedLevel(level);
    setSavingCheck(true);
    try {
      const res = await fetch("/api/understanding-checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: lesson.id,
          understanding_level: level,
          timing: "lesson_check",
        }),
      });
      if (!res.ok) throw new Error("Could not record understanding check.");
      setCheckedSaved(true);
      toast.success("Understanding check saved!");
    } catch {
      toast.error("Failed to save understanding check.");
    } finally {
      setSavingCheck(false);
    }
  }

  async function markAltViewed(id: string) {
    if (viewedAltIds.has(id)) return;
    setViewedAltIds((prev) => new Set(prev).add(id));
    await fetch(`/api/alternative-explanations/${id}/view`, {
      method: "POST",
    }).catch(() => {});
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href={`/student/classes/${lesson.class_id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {lesson.class_name || "class"}
        </Link>
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {lesson.title}
          </h1>
          <Badge variant="neutral">
            Updated {formatDate(lesson.updated_at)}
          </Badge>
        </div>
        {lesson.description && (
          <p className="text-sm text-[#64748B]">{lesson.description}</p>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          {/* Lesson Content */}
          <Card>
            <CardHeader>
              <CardTitle>Lesson Guide</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="whitespace-pre-wrap text-sm sm:text-base text-[#0F172A] leading-relaxed bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-5">
                {lesson.content}
              </div>

              {lesson.attachments && lesson.attachments.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Attached Resources
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {lesson.attachments.map((att, idx) => (
                      <a
                        key={idx}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#4338CA] hover:bg-[#F1F5F9]"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        {att.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Understanding Self-Assessment */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#4338CA]" />
                Check Your Understanding
              </CardTitle>
              <CardDescription>
                Be honest with yourself—your answer helps your teacher see how
                the lesson landed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-2.5">
                {UNDERSTANDING_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={savingCheck}
                    onClick={() => submitUnderstandingCheck(opt.value)}
                    className={cn(
                      "rounded-xl border p-3.5 text-start text-sm font-semibold transition-all cursor-pointer",
                      selectedLevel === opt.value
                        ? opt.tone
                        : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {checkedSaved && (
                <p className="text-xs font-medium text-[#059669]">
                  Recorded! Try a quiz below to test your understanding in action.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Alternative Explanations */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-[#14B8A6]" />
                Alternative Explanations from Your Teacher ({altExplanations.length})
              </CardTitle>
              <CardDescription>
                Additional ways to understand this lesson, with examples and
                practice exercises.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {altExplanations.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  No alternative explanations published for this lesson yet.
                </p>
              ) : (
                altExplanations.map((alt) => (
                  <div
                    key={alt.id}
                    onMouseEnter={() => markAltViewed(alt.id)}
                    onClick={() => markAltViewed(alt.id)}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="font-semibold text-[#0F172A]">{alt.title}</h4>
                      <Badge variant="teal">Teacher Guide</Badge>
                    </div>
                    <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                      {alt.content}
                    </p>
                    {alt.examples && (
                      <div className="rounded-lg bg-white border border-[#E2E8F0] p-3 text-xs space-y-1">
                        <span className="font-semibold text-[#4338CA] block">
                          Examples
                        </span>
                        <p className="whitespace-pre-wrap text-[#0F172A]">
                          {alt.examples}
                        </p>
                      </div>
                    )}
                    {alt.practice_exercises && (
                      <div className="rounded-lg bg-white border border-[#E2E8F0] p-3 text-xs space-y-1">
                        <span className="font-semibold text-[#0F766E] block">
                          Practice Exercises
                        </span>
                        <p className="whitespace-pre-wrap text-[#0F172A]">
                          {alt.practice_exercises}
                        </p>
                      </div>
                    )}
                    {alt.media_url && (
                      <div className="pt-1">
                        {alt.media_type === "image" ? (
                          <img
                            src={alt.media_url}
                            alt={alt.title}
                            className="max-h-64 rounded-lg border border-[#E2E8F0]"
                          />
                        ) : alt.media_type === "audio" ? (
                          <audio controls src={alt.media_url} className="w-full" />
                        ) : alt.media_type === "video" ? (
                          <video
                            controls
                            src={alt.media_url}
                            className="max-h-72 rounded-lg w-full"
                          />
                        ) : (
                          <a
                            href={alt.media_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-[#4338CA] underline"
                          >
                            Open attached resource
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: Quizzes & 4 Services */}
        <div className="lg:col-span-4 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ClipboardList className="h-5 w-5 text-[#4338CA]" />
                Lesson Quizzes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {quizzes.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  No quizzes published for this lesson yet.
                </p>
              ) : (
                quizzes.map((qz) => (
                  <div
                    key={qz.id}
                    className="rounded-xl border border-[#E2E8F0] p-3.5 bg-[#F8FAFC] space-y-2.5"
                  >
                    <h4 className="font-semibold text-sm text-[#0F172A]">
                      {qz.title}
                    </h4>
                    {qz.description && (
                      <p className="text-xs text-[#64748B]">{qz.description}</p>
                    )}
                    <Button size="sm" className="w-full" asChild>
                      <Link href={`/student/quizzes/${qz.id}`}>
                        Start quiz
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Need support or want to share?</CardTitle>
              <CardDescription>
                Jump directly into any service for &ldquo;{lesson.title}&rdquo;.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href={`/student/difficulties?lessonId=${lesson.id}`}>
                  <HelpCircle className="h-4 w-4 text-[#D97706]" />
                  Report a difficulty
                </Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href={`/student/explain?lessonId=${lesson.id}`}>
                  <Sparkles className="h-4 w-4 text-[#14B8A6]" />
                  Explain to a friend
                </Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href={`/student/collaborate?lessonId=${lesson.id}`}>
                  <MessageSquare className="h-4 w-4 text-[#3B82F6]" />
                  Ask in Let&apos;s Collaborate
                </Link>
              </Button>
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href={`/student/voice?lessonId=${lesson.id}`}>
                  <Mic className="h-4 w-4 text-[#4338CA]" />
                  Share My Learning Voice
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
