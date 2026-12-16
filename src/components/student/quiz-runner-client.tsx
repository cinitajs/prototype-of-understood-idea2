"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  History,
  RotateCcw,
  XCircle,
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
import { cn, formatDateTime, UNDERSTANDING_LABELS } from "@/lib/utils";
import type {
  Question,
  Quiz,
  QuizAttempt,
  UnderstandingLevel,
} from "@/types/domain";

const LEVELS: Array<{ value: UnderstandingLevel; label: string }> = [
  { value: "complete", label: "I understand completely" },
  { value: "mostly", label: "I understand most of it" },
  { value: "little", label: "I understand a little" },
  { value: "none", label: "I don't understand" },
];

export function QuizRunnerClient({
  quiz,
  lessonTitle,
  questions,
  initialAttempts,
}: {
  quiz: Quiz;
  lessonTitle: string;
  questions: Array<Omit<Question, "correct_answer">>;
  initialAttempts: QuizAttempt[];
}) {
  const router = useRouter();
  const [attempts, setAttempts] = useState<QuizAttempt[]>(initialAttempts);
  const [understandingBefore, setUnderstandingBefore] =
    useState<UnderstandingLevel | null>(null);
  const [understandingAfter, setUnderstandingAfter] =
    useState<UnderstandingLevel | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<QuizAttempt | null>(null);
  const [started, setStarted] = useState(initialAttempts.length === 0);

  const canRetry = quiz.allow_retry || attempts.length === 0;
  const currentQ = questions[currentIdx];

  function selectAnswer(questionId: string, option: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  }

  async function handleSubmitQuiz() {
    if (questions.some((q) => !answers[q.id])) {
      toast.error("Please answer every question before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quiz_id: quiz.id,
          answers,
          understanding_before: understandingBefore ?? undefined,
          understanding_after: understandingAfter ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit quiz.");

      setLatestResult(data.attempt);
      setAttempts((prev) => [data.attempt, ...prev]);
      setStarted(false);
      toast.success(
        `Quiz graded: ${data.attempt.score}/${data.attempt.total_points} (${Math.round(data.attempt.percentage)}%)`
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  function startRetry() {
    setAnswers({});
    setCurrentIdx(0);
    setLatestResult(null);
    setStarted(true);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="space-y-1">
        <Link
          href={`/student/lessons/${quiz.lesson_id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to lesson: {lessonTitle}
        </Link>
        <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {quiz.title}
            </h1>
            {quiz.description && (
              <p className="text-sm text-[#64748B] mt-1">{quiz.description}</p>
            )}
          </div>
          {!started && canRetry && (
            <Button onClick={startRetry}>
              <RotateCcw className="h-4 w-4" />
              {attempts.length > 0 ? "Retry quiz" : "Start quiz"}
            </Button>
          )}
        </div>
      </div>

      {/* Active Quiz Taking Flow */}
      {started && canRetry && (
        <div className="space-y-5">
          {/* Before-quiz understanding check */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Before you answer: how well do you understand &ldquo;{lessonTitle}&rdquo;?
              </CardTitle>
              <CardDescription>
                Comparing how you feel before the quiz with your results helps
                identify tricky spots.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-4 gap-2">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => setUnderstandingBefore(lvl.value)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-semibold text-start transition-colors cursor-pointer",
                    understandingBefore === lvl.value
                      ? "border-[#4338CA] bg-[#E3DFFF] text-[#1F00A4]"
                      : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                  )}
                >
                  {lvl.label}
                </button>
              ))}
            </CardContent>
          </Card>

          {/* Question Stepper */}
          {currentQ && (
            <Card>
              <CardHeader className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <Badge variant="default">
                    Question {currentIdx + 1} of {questions.length}
                  </Badge>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {questions.map((q, idx) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={cn(
                          "h-7 w-7 rounded-lg text-xs font-semibold tabular-nums border cursor-pointer",
                          idx === currentIdx
                            ? "bg-[#4338CA] text-white border-[#4338CA]"
                            : answers[q.id]
                            ? "bg-[#CCFBF1] text-[#003731] border-[#14B8A6]"
                            : "bg-white text-[#475569] border-[#CBD5E1]"
                        )}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <CardTitle className="text-lg pt-3">
                  {currentQ.question_text}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 sm:p-6 space-y-4">
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const selected = answers[currentQ.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => selectAnswer(currentQ.id, opt)}
                        className={cn(
                          "w-full rounded-xl border p-4 text-start text-sm font-medium transition-all cursor-pointer flex items-center justify-between gap-3",
                          selected
                            ? "border-[#4338CA] bg-[#E3DFFF]/50 text-[#1F00A4] font-semibold"
                            : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]"
                        )}
                      >
                        <span>{opt}</span>
                        <span
                          className={cn(
                            "h-4 w-4 rounded-full border shrink-0",
                            selected
                              ? "border-[#4338CA] bg-[#4338CA]"
                              : "border-[#CBD5E1]"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>

                {currentIdx === questions.length - 1 && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                    <p className="text-xs font-semibold text-[#0F172A]">
                      Optional: After answering these questions, how do you feel?
                    </p>
                    <div className="grid sm:grid-cols-4 gap-2">
                      {LEVELS.map((lvl) => (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() => setUnderstandingAfter(lvl.value)}
                          className={cn(
                            "rounded-lg border px-2.5 py-2 text-xs font-semibold text-start cursor-pointer",
                            understandingAfter === lvl.value
                              ? "border-[#14B8A6] bg-[#CCFBF1] text-[#003731]"
                              : "border-[#E2E8F0] bg-white text-[#475569]"
                          )}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Previous
                  </Button>

                  {currentIdx < questions.length - 1 ? (
                    <Button
                      type="button"
                      onClick={() =>
                        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                      }
                    >
                      Next question
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitQuiz}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {submitting ? "Grading quiz..." : "Finish & grade quiz"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Immediate Result / Review Mistakes */}
      {latestResult && (
        <Card className="border-[#4338CA]/40">
          <CardHeader className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <Badge variant="default">Quiz Graded</Badge>
                <CardTitle className="text-xl mt-1.5">
                  Your Score: {latestResult.score} / {latestResult.total_points} (
                  <span className="tabular-nums">
                    {Math.round(latestResult.percentage)}%
                  </span>
                  )
                </CardTitle>
              </div>
              {understandingBefore && (
                <div className="text-xs text-[#475569]">
                  Self-check before quiz:{" "}
                  <strong>{UNDERSTANDING_LABELS[understandingBefore]}</strong>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-5 sm:p-6 space-y-3">
            <h3 className="font-semibold text-sm text-[#0F172A]">
              Answer Review & Explanations
            </h3>
            {(latestResult.answers ?? []).map((ans, idx) => (
              <div
                key={ans.id}
                className={cn(
                  "rounded-xl border p-4 space-y-1.5",
                  ans.is_correct
                    ? "border-[#A7F3D0] bg-[#ECFDF5]"
                    : "border-[#FECACA] bg-[#FEF2F2]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {idx + 1}. {ans.question_text}
                  </p>
                  {ans.is_correct ? (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Correct
                    </Badge>
                  ) : (
                    <Badge variant="error">
                      <XCircle className="h-3.5 w-3.5" />
                      Incorrect
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[#334155]">
                  Your answer: <strong>{ans.answer}</strong>
                  {!ans.is_correct && ans.correct_answer && (
                    <>
                      {" · "}Correct answer:{" "}
                      <strong className="text-[#064E3B]">
                        {ans.correct_answer}
                      </strong>
                    </>
                  )}
                </p>
                {ans.explanation && (
                  <p className="text-xs text-[#475569] pt-1">
                    <strong>Explanation:</strong> {ans.explanation}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Attempt History */}
      {attempts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <History className="h-5 w-5 text-[#4338CA]" />
              Attempt History ({attempts.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {attempts.map((att, idx) => {
              const correctCount = (att.answers ?? []).filter(
                (a) => a.is_correct
              ).length;
              const wrongCount = (att.answers ?? []).length - correctCount;
              return (
                <div
                  key={att.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAFC]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      Attempt #{attempts.length - idx}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {formatDateTime(att.submitted_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap tabular-nums">
                    <Badge variant="success">{correctCount} correct</Badge>
                    <Badge variant={wrongCount > 0 ? "warning" : "neutral"}>
                      {wrongCount} incorrect
                    </Badge>
                    <Badge variant="default">
                      {att.score}/{att.total_points} ({Math.round(att.percentage)}%)
                    </Badge>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
