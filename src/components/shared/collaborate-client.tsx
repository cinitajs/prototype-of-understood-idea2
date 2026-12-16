"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  EyeOff,
  MessageSquare,
  Plus,
  Search,
  ShieldAlert,
  Star,
  ThumbsUp,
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
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn, formatDateTime } from "@/lib/utils";
import type { DiscussionQuestion, Lesson, UserRole } from "@/types/domain";

export function CollaborateClient({
  role,
  lessons,
  initialQuestions,
}: {
  role: UserRole;
  lessons: Lesson[];
  initialQuestions: DiscussionQuestion[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [questions, setQuestions] = useState(initialQuestions);
  const [filterLessonId, setFilterLessonId] = useState(
    searchParams.get("lessonId") || ""
  );
  const [searchText, setSearchText] = useState("");

  // New question form
  const [newLessonId, setNewLessonId] = useState(
    searchParams.get("lessonId") || lessons[0]?.id || ""
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [conceptTag, setConceptTag] = useState("");
  const [postingQuestion, setPostingQuestion] = useState(false);

  // Answer / reply states
  const [answerText, setAnswerText] = useState<Record<string, string>>({});
  const [replyParentId, setReplyParentId] = useState<Record<string, string | null>>({});
  const [teacherCorrectionFlag, setTeacherCorrectionFlag] = useState<
    Record<string, boolean>
  >({});

  async function refreshQuestions(lessonFilter = filterLessonId, search = searchText) {
    const qs = new URLSearchParams();
    if (lessonFilter) qs.set("lessonId", lessonFilter);
    if (search.trim()) qs.set("search", search.trim());
    const res = await fetch(`/api/discussions?${qs.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setQuestions(data.questions);
    }
  }

  async function handleAskQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!newLessonId) {
      toast.error("Please select a lesson.");
      return;
    }
    setPostingQuestion(true);
    try {
      const res = await fetch("/api/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: newLessonId,
          title,
          content,
          concept_tag: conceptTag,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not post question.");
      setTitle("");
      setContent("");
      setConceptTag("");
      toast.success("Question posted to class discussion.");
      await refreshQuestions();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to post question.");
    } finally {
      setPostingQuestion(false);
    }
  }

  async function handlePostAnswer(questionId: string) {
    const text = (answerText[questionId] || "").trim();
    if (!text) return;

    const res = await fetch(`/api/discussions/${questionId}/answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: text,
        parent_answer_id: replyParentId[questionId] || null,
        is_teacher_correction: Boolean(teacherCorrectionFlag[questionId]),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not post answer.");
      return;
    }
    setAnswerText((prev) => ({ ...prev, [questionId]: "" }));
    setReplyParentId((prev) => ({ ...prev, [questionId]: null }));
    setTeacherCorrectionFlag((prev) => ({ ...prev, [questionId]: false }));
    toast.success("Response posted.");
    await refreshQuestions();
  }

  async function toggleAnswerHelpful(answerId: string) {
    const res = await fetch(`/api/discussions/answers/${answerId}/helpful`, {
      method: "POST",
    });
    if (!res.ok) return;
    await refreshQuestions();
  }

  async function moderateItem(
    targetType: "question" | "answer",
    targetId: string,
    patch: { isHighlighted?: boolean; isModerated?: boolean }
  ) {
    const res = await fetch("/api/discussions/moderate", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, ...patch }),
    });
    if (!res.ok) {
      toast.error("Moderation update failed.");
      return;
    }
    toast.success("Discussion updated.");
    await refreshQuestions();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          {role === "teacher" ? "Class Discussions & Moderation" : "Let's Collaborate"}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          {role === "teacher"
            ? "Monitor lesson questions, highlight helpful peer answers, correct misinformation, and moderate threads."
            : "Ask lesson questions, help classmates understand concepts, and learn from highlighted answers."}
        </p>
      </div>

      {/* Filter & Search */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#64748B] absolute start-3 top-3" />
            <Input
              className="ps-9"
              placeholder="Search questions by keyword..."
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                refreshQuestions(filterLessonId, e.target.value);
              }}
            />
          </div>
          <Select
            aria-label="Filter discussions by lesson"
            value={filterLessonId}
            onChange={(e) => {
              setFilterLessonId(e.target.value);
              refreshQuestions(e.target.value, searchText);
            }}
            className="sm:w-64"
          >
            <option value="">All lessons</option>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Ask Question Column */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Plus className="h-5 w-5 text-[#3B82F6]" />
              Ask a lesson question
            </CardTitle>
            <CardDescription>
              Keep discussions focused on a specific lesson topic.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                No accessible lessons available yet.
              </p>
            ) : (
              <form onSubmit={handleAskQuestion} className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="dq-lesson">Lesson</Label>
                  <Select
                    id="dq-lesson"
                    value={newLessonId}
                    onChange={(e) => setNewLessonId(e.target.value)}
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dq-title">Question title</Label>
                  <Input
                    id="dq-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. When do we add -es instead of -s?"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dq-content">Details</Label>
                  <Textarea
                    id="dq-content"
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Share what you tried or what confused you..."
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dq-tag">Concept tag (optional)</Label>
                  <Input
                    id="dq-tag"
                    value={conceptTag}
                    onChange={(e) => setConceptTag(e.target.value)}
                    placeholder="e.g. third_person_es"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={postingQuestion}
                  className="w-full"
                >
                  <MessageSquare className="h-4 w-4" />
                  {postingQuestion ? "Posting question..." : "Post question"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Questions Feed */}
        <div className="lg:col-span-8 space-y-4">
          {questions.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-[#64748B]">
                No discussion questions match this filter yet.
              </CardContent>
            </Card>
          ) : (
            questions.map((q) => {
              const allAnswers = q.answers ?? [];
              const topLevel = allAnswers.filter((a) => !a.parent_answer_id);
              const repliesByParent = new Map<string, typeof allAnswers>();
              for (const a of allAnswers) {
                if (a.parent_answer_id) {
                  const arr = repliesByParent.get(a.parent_answer_id) ?? [];
                  arr.push(a);
                  repliesByParent.set(a.parent_answer_id, arr);
                }
              }

              return (
                <Card
                  key={q.id}
                  className={q.is_moderated ? "opacity-60 border-[#FECACA]" : ""}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="secondary">{q.lesson_title}</Badge>
                          {q.concept_tag && (
                            <Badge variant="neutral">{q.concept_tag}</Badge>
                          )}
                          {q.is_moderated && (
                            <Badge variant="error">Hidden by teacher</Badge>
                          )}
                        </div>
                        <CardTitle className="text-lg pt-1">{q.title}</CardTitle>
                        <CardDescription>
                          Asked by {q.author_name} · {formatDateTime(q.created_at)}
                        </CardDescription>
                      </div>

                      {role === "teacher" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            moderateItem("question", q.id, {
                              isModerated: !q.is_moderated,
                            })
                          }
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          {q.is_moderated ? "Restore" : "Hide"}
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-[#334155] whitespace-pre-wrap">
                      {q.content}
                    </p>

                    {/* Answers list */}
                    <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                      {topLevel.map((ans) => {
                        const childReplies = repliesByParent.get(ans.id) ?? [];
                        return (
                          <div key={ans.id} className="space-y-2">
                            <div
                              className={cn(
                                "rounded-xl border p-3.5 space-y-2",
                                ans.is_teacher_correction
                                  ? "border-[#4338CA] bg-[#E3DFFF]/30"
                                  : ans.is_highlighted
                                  ? "border-[#14B8A6] bg-[#CCFBF1]/40"
                                  : "border-[#E2E8F0] bg-[#F8FAFC]"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-semibold text-[#0F172A]">
                                    {ans.author_name}
                                  </span>
                                  {ans.author_role === "teacher" && (
                                    <Badge variant="default">Teacher</Badge>
                                  )}
                                  {ans.is_teacher_correction && (
                                    <Badge variant="warning">
                                      <ShieldAlert className="h-3 w-3" />
                                      Misinformation correction
                                    </Badge>
                                  )}
                                  {ans.is_highlighted && (
                                    <Badge variant="teal">
                                      <Star className="h-3 w-3" />
                                      Highlighted answer
                                    </Badge>
                                  )}
                                  {ans.is_moderated && (
                                    <Badge variant="error">Moderated</Badge>
                                  )}
                                </div>
                                <span className="text-[11px] text-[#64748B]">
                                  {formatDateTime(ans.created_at)}
                                </span>
                              </div>

                              <p className="text-sm text-[#0F172A]">
                                {ans.content}
                              </p>

                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={ans.user_voted ? "secondary" : "ghost"}
                                  onClick={() => toggleAnswerHelpful(ans.id)}
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" />
                                  Helpful ({ans.helpful_count})
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setReplyParentId((prev) => ({
                                      ...prev,
                                      [q.id]: ans.id,
                                    }))
                                  }
                                >
                                  Reply
                                </Button>
                                {role === "teacher" && (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        moderateItem("answer", ans.id, {
                                          isHighlighted: !ans.is_highlighted,
                                        })
                                      }
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                                      {ans.is_highlighted
                                        ? "Unhighlight"
                                        : "Highlight"}
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="text-[#DC2626]"
                                      onClick={() =>
                                        moderateItem("answer", ans.id, {
                                          isModerated: !ans.is_moderated,
                                        })
                                      }
                                    >
                                      {ans.is_moderated ? "Restore" : "Hide"}
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>

                            {childReplies.map((rep) => (
                              <div
                                key={rep.id}
                                className="ms-6 rounded-lg border border-[#E2E8F0] bg-white p-3 space-y-1"
                              >
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[#0F172A]">
                                    {rep.author_name}
                                  </span>
                                  <span className="text-[#64748B]">
                                    {formatDateTime(rep.created_at)}
                                  </span>
                                </div>
                                <p className="text-xs text-[#334155]">
                                  {rep.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        );
                      })}

                      {/* Answer / Reply Box */}
                      <div className="space-y-2 pt-1">
                        {replyParentId[q.id] && (
                          <div className="flex items-center justify-between text-xs text-[#4338CA] bg-[#E3DFFF]/40 px-3 py-1.5 rounded-lg">
                            <span>Replying to a specific answer</span>
                            <button
                              type="button"
                              className="underline cursor-pointer"
                              onClick={() =>
                                setReplyParentId((prev) => ({
                                  ...prev,
                                  [q.id]: null,
                                }))
                              }
                            >
                              Cancel reply
                            </button>
                          </div>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input
                            value={answerText[q.id] || ""}
                            onChange={(e) =>
                              setAnswerText((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                            placeholder="Write an answer or explanation..."
                          />
                          <Button
                            type="button"
                            onClick={() => handlePostAnswer(q.id)}
                          >
                            Submit answer
                          </Button>
                        </div>
                        {role === "teacher" && (
                          <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(teacherCorrectionFlag[q.id])}
                              onChange={(e) =>
                                setTeacherCorrectionFlag((prev) => ({
                                  ...prev,
                                  [q.id]: e.target.checked,
                                }))
                              }
                              className="accent-[#4338CA]"
                            />
                            Mark as teacher clarification / misinformation correction
                          </label>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
