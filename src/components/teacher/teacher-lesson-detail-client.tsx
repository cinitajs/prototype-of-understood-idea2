"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  FileUploadButton,
  type UploadedFileMeta,
} from "@/components/shared/file-upload-button";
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
import type { Lesson, Question, Quiz } from "@/types/domain";

interface DraftQuestion {
  question_text: string;
  question_type: "multiple_choice" | "true_false";
  options: string[];
  correct_answer: string;
  explanation: string;
  concept_tag: string;
  points: number;
}

const emptyQuestion = (): DraftQuestion => ({
  question_text: "",
  question_type: "multiple_choice",
  options: ["", "", "", ""],
  correct_answer: "",
  explanation: "",
  concept_tag: "",
  points: 1,
});

export function TeacherLessonDetailClient({
  initialLesson,
  initialQuizzes,
}: {
  initialLesson: Lesson;
  initialQuizzes: Array<Quiz & { questions: Question[] }>;
}) {
  const router = useRouter();
  const [lesson, setLesson] = useState(initialLesson);
  const [quizzes, setQuizzes] = useState(initialQuizzes);

  const [title, setTitle] = useState(initialLesson.title);
  const [description, setDescription] = useState(initialLesson.description);
  const [content, setContent] = useState(initialLesson.content);
  const [isPublished, setIsPublished] = useState(initialLesson.is_published);
  const [attachments, setAttachments] = useState<UploadedFileMeta[]>(
    initialLesson.attachments ?? []
  );
  const [savingLesson, setSavingLesson] = useState(false);

  // Quiz Builder Modal
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDesc, setQuizDesc] = useState("");
  const [allowRetry, setAllowRetry] = useState(true);
  const [quizPublished, setQuizPublished] = useState(true);
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  async function handleSaveLesson(e: React.FormEvent) {
    e.preventDefault();
    setSavingLesson(true);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          content,
          is_published: isPublished,
          attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setLesson(data.lesson);
      toast.success("Lesson changes saved.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save lesson.");
    } finally {
      setSavingLesson(false);
    }
  }

  function updateQuestion(idx: number, patch: Partial<DraftQuestion>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function updateOption(qIdx: number, oIdx: number, val: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[oIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  }

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = questions.map((q) => {
      const opts =
        q.question_type === "true_false"
          ? ["True", "False"]
          : q.options.map((o) => o.trim()).filter(Boolean);
      return {
        ...q,
        options: opts,
        correct_answer: q.correct_answer || opts[0] || "",
      };
    });

    if (cleaned.some((q) => q.options.length < 2 || !q.correct_answer)) {
      toast.error("Each question needs at least 2 options and a selected correct answer.");
      return;
    }

    setSavingQuiz(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: lesson.id,
          title: quizTitle,
          description: quizDesc,
          allow_retry: allowRetry,
          is_published: quizPublished,
          questions: cleaned,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create quiz.");

      toast.success(`Quiz "${quizTitle}" created!`);
      setQuizModalOpen(false);
      setQuizTitle("");
      setQuizDesc("");
      setQuestions([emptyQuestion()]);
      router.refresh();
      // Refresh quizzes locally by fetching lesson detail
      const detailRes = await fetch(`/api/lessons/${lesson.id}`);
      if (detailRes.ok) {
        const detail = await detailRes.json();
        setQuizzes(detail.quizzes);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create quiz.");
    } finally {
      setSavingQuiz(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/teacher/classes/${lesson.class_id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {lesson.class_name || "class"}
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {lesson.title}
          </h1>
        </div>
        <Button onClick={() => setQuizModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Create quiz for lesson
        </Button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Edit Lesson */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Lesson Content & Resources</CardTitle>
            <CardDescription>
              Edit lesson text, attachments, or publication state.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveLesson} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-lesson-title">Title</Label>
                <Input
                  id="edit-lesson-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-lesson-desc">Description</Label>
                <Input
                  id="edit-lesson-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-lesson-content">Formatted content</Label>
                <Textarea
                  id="edit-lesson-content"
                  rows={10}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Attachments</Label>
                  <FileUploadButton
                    bucket="lesson-resources"
                    label="Upload attachment"
                    onUploaded={(file) => setAttachments((prev) => [...prev, file])}
                  />
                </div>
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <Badge key={idx} variant="neutral">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                        >
                          {att.name}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="ms-1.5 text-[#DC2626] cursor-pointer"
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#4338CA]"
                />
                Published to students
              </label>

              <Button type="submit" disabled={savingLesson}>
                <Save className="h-4 w-4" />
                {savingLesson ? "Saving changes..." : "Save lesson changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Associated Quizzes */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#4338CA]" />
              Lesson Quizzes ({quizzes.length})
            </CardTitle>
            <CardDescription>
              Auto-graded multiple-choice and true/false checks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {quizzes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center space-y-2">
                <p className="text-sm text-[#64748B]">
                  No quizzes attached to this lesson yet.
                </p>
                <Button size="sm" onClick={() => setQuizModalOpen(true)}>
                  Build a quiz
                </Button>
              </div>
            ) : (
              quizzes.map((qz) => (
                <div
                  key={qz.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-[#0F172A]">{qz.title}</h4>
                    <Badge variant={qz.is_published ? "success" : "neutral"}>
                      {qz.is_published ? "Published" : "Draft"}
                    </Badge>
                  </div>
                  {qz.description && (
                    <p className="text-xs text-[#64748B]">{qz.description}</p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-[#475569] tabular-nums">
                    <span>{qz.questions?.length ?? 0} questions</span>
                    <span>·</span>
                    <span>{qz.allow_retry ? "Retries allowed" : "Single attempt"}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Quiz Dialog */}
      <Dialog open={quizModalOpen} onOpenChange={setQuizModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create quiz for &ldquo;{lesson.title}&rdquo;</DialogTitle>
            <DialogDescription>
              Add questions with explanations and optional concept tags for the
              rule-based learning analysis engine.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateQuiz} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="quiz-title">Quiz title</Label>
                <Input
                  id="quiz-title"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="e.g. Present Simple Practice Quiz"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiz-desc">Description</Label>
                <Input
                  id="quiz-desc"
                  value={quizDesc}
                  onChange={(e) => setQuizDesc(e.target.value)}
                  placeholder="Short instructions for students"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowRetry}
                  onChange={(e) => setAllowRetry(e.target.checked)}
                  className="h-4 w-4 accent-[#4338CA]"
                />
                Allow student retries
              </label>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={quizPublished}
                  onChange={(e) => setQuizPublished(e.target.checked)}
                  className="h-4 w-4 accent-[#4338CA]"
                />
                Publish quiz immediately
              </label>
            </div>

            <div className="space-y-4">
              {questions.map((q, qIdx) => {
                const optionPool =
                  q.question_type === "true_false"
                    ? ["True", "False"]
                    : q.options.filter((o) => o.trim().length > 0);
                return (
                  <div
                    key={qIdx}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#4338CA]">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <Select
                          value={q.question_type}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              question_type: e.target.value as
                                | "multiple_choice"
                                | "true_false",
                              correct_answer:
                                e.target.value === "true_false" ? "True" : "",
                            })
                          }
                          className="h-8 w-40 text-xs"
                        >
                          <option value="multiple_choice">Multiple Choice</option>
                          <option value="true_false">True / False</option>
                        </Select>
                        {questions.length > 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setQuestions((prev) =>
                                prev.filter((_, i) => i !== qIdx)
                              )
                            }
                          >
                            <Trash2 className="h-4 w-4 text-[#DC2626]" />
                          </Button>
                        )}
                      </div>
                    </div>

                    <Input
                      placeholder="Enter question text..."
                      value={q.question_text}
                      onChange={(e) =>
                        updateQuestion(qIdx, { question_text: e.target.value })
                      }
                      required
                    />

                    {q.question_type === "multiple_choice" && (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => (
                          <Input
                            key={oIdx}
                            placeholder={`Option ${oIdx + 1}`}
                            value={opt}
                            onChange={(e) =>
                              updateOption(qIdx, oIdx, e.target.value)
                            }
                            required={oIdx < 2}
                          />
                        ))}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Correct answer</Label>
                        <Select
                          value={q.correct_answer}
                          onChange={(e) =>
                            updateQuestion(qIdx, { correct_answer: e.target.value })
                          }
                          required
                        >
                          <option value="">Select correct option</option>
                          {optionPool.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Concept tag (optional)</Label>
                        <Input
                          placeholder="e.g. third_person_es"
                          value={q.concept_tag}
                          onChange={(e) =>
                            updateQuestion(qIdx, { concept_tag: e.target.value })
                          }
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Points</Label>
                        <Input
                          type="number"
                          min={1}
                          max={20}
                          value={q.points}
                          onChange={(e) =>
                            updateQuestion(qIdx, {
                              points: Number(e.target.value) || 1,
                            })
                          }
                        />
                      </div>
                    </div>

                    <Input
                      placeholder="Explanation shown when reviewing mistakes..."
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuestion(qIdx, { explanation: e.target.value })
                      }
                    />
                  </div>
                );
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setQuestions((prev) => [...prev, emptyQuestion()])
                }
              >
                <Plus className="h-4 w-4" />
                Add another question
              </Button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuizModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingQuiz}>
                <CheckCircle2 className="h-4 w-4" />
                {savingQuiz ? "Publishing quiz..." : "Publish quiz"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
