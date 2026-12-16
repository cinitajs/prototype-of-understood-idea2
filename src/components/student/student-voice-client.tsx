"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mic, Send } from "lucide-react";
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
import {
  CLARITY_LABELS,
  cn,
  formatDateTime,
  LEARNING_METHOD_LABELS,
  SPEED_LABELS,
} from "@/lib/utils";
import type {
  ClarityRating,
  Lesson,
  LessonFeedback,
  PreferredLearningMethod,
  TeachingSpeed,
} from "@/types/domain";

export function StudentVoiceClient({
  lessons,
  initialFeedback,
}: {
  lessons: Lesson[];
  initialFeedback: LessonFeedback[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [feedbackList, setFeedbackList] = useState(initialFeedback);
  const [lessonId, setLessonId] = useState(
    searchParams.get("lessonId") || lessons[0]?.id || ""
  );
  const [clarity, setClarity] = useState<ClarityRating>("clear");
  const [method, setMethod] =
    useState<PreferredLearningMethod>("additional_examples");
  const [speed, setSpeed] = useState<TeachingSpeed>("no");
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonId) {
      toast.error("Please select a lesson.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: lessonId,
          clarity_rating: clarity,
          preferred_learning_method: method,
          teaching_speed: speed,
          comments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit feedback.");
      setFeedbackList((prev) => [data.feedback, ...prev]);
      setComments("");
      toast.success("Thank you! Your learning voice was recorded privately.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          My Learning Voice
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Tell your teacher how clear the lesson felt and what teaching approach
          helps you learn best.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-[#4338CA]" />
              Share lesson feedback
            </CardTitle>
            <CardDescription className="flex items-start gap-2 pt-1">
              <Lock className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <span>
                Your feedback is private from classmates and aggregated
                anonymously in your teacher&apos;s teaching review.
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Join a class with lessons to submit feedback.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="voice-lesson">Select lesson</Label>
                  <Select
                    id="voice-lesson"
                    value={lessonId}
                    onChange={(e) => setLessonId(e.target.value)}
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.class_name})
                      </option>
                    ))}
                  </Select>
                </div>

                {/* Q1 */}
                <div className="space-y-2">
                  <Label>1. Was the lesson clear?</Label>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {(
                      Object.entries(CLARITY_LABELS) as Array<[ClarityRating, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setClarity(val)}
                        className={cn(
                          "rounded-xl border px-3.5 py-2.5 text-start text-sm font-medium cursor-pointer",
                          clarity === val
                            ? "border-[#4338CA] bg-[#E3DFFF]/50 text-[#1F00A4] font-semibold"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Q2 */}
                <div className="space-y-2">
                  <Label>2. What helps you understand better?</Label>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {(
                      Object.entries(LEARNING_METHOD_LABELS) as Array<
                        [PreferredLearningMethod, string]
                      >
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setMethod(val)}
                        className={cn(
                          "rounded-xl border px-3.5 py-2.5 text-start text-sm font-medium cursor-pointer",
                          method === val
                            ? "border-[#14B8A6] bg-[#CCFBF1]/60 text-[#003731] font-semibold"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Q3 */}
                <div className="space-y-2">
                  <Label>3. Did the teacher explain too quickly?</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["yes", "Yes"],
                        ["no", "No"],
                        ["sometimes", "Sometimes"],
                      ] as Array<[TeachingSpeed, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSpeed(val)}
                        className={cn(
                          "rounded-xl border px-3 py-2.5 text-center text-sm font-medium cursor-pointer",
                          speed === val
                            ? "border-[#4338CA] bg-[#E3DFFF]/50 text-[#1F00A4] font-semibold"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="voice-comments">Optional comments</Label>
                  <Textarea
                    id="voice-comments"
                    rows={3}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Share any suggestion that would help you learn better..."
                  />
                </div>

                <Button type="submit" disabled={submitting} className="w-full">
                  <Send className="h-4 w-4" />
                  {submitting ? "Sending feedback..." : "Send my learning voice"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Your Submitted Feedback ({feedbackList.length})</CardTitle>
            <CardDescription>Only visible to you.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {feedbackList.length === 0 ? (
              <p className="text-sm text-[#64748B] py-6 text-center">
                No feedback submitted yet.
              </p>
            ) : (
              feedbackList.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">{f.lesson_title}</Badge>
                    <span className="text-[11px] text-[#64748B]">
                      {formatDateTime(f.created_at)}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-[#334155]">
                    <p>
                      Clarity: <strong>{CLARITY_LABELS[f.clarity_rating]}</strong>
                    </p>
                    <p>
                      Helpful method:{" "}
                      <strong>
                        {LEARNING_METHOD_LABELS[f.preferred_learning_method]}
                      </strong>
                    </p>
                    <p>
                      Pace too fast?:{" "}
                      <strong>{SPEED_LABELS[f.teaching_speed]}</strong>
                    </p>
                  </div>
                  {f.comments && (
                    <p className="text-xs text-[#475569] italic">
                      &ldquo;{f.comments}&rdquo;
                    </p>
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
