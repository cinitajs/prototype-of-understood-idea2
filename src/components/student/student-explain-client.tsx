"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Edit3,
  ImageIcon,
  MessageSquare,
  Music,
  Send,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import { FileUploadButton } from "@/components/shared/file-upload-button";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatDate } from "@/lib/utils";
import type { Lesson, PeerExplanation } from "@/types/domain";

export function StudentExplainClient({
  userId,
  lessons,
  initialExplanations,
}: {
  userId: string;
  lessons: Lesson[];
  initialExplanations: PeerExplanation[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preLessonId = searchParams.get("lessonId") || lessons[0]?.id || "";

  const [explanations, setExplanations] = useState(initialExplanations);
  const [filterLessonId, setFilterLessonId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [lessonId, setLessonId] = useState(preLessonId);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [examples, setExamples] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const approvedFeed = explanations.filter(
    (e) =>
      e.status === "approved" &&
      (!filterLessonId || e.lesson_id === filterLessonId)
  );
  const myExplanations = explanations.filter((e) => e.student_id === userId);

  function loadForEdit(exp: PeerExplanation) {
    setEditingId(exp.id);
    setLessonId(exp.lesson_id);
    setTitle(exp.title);
    setContent(exp.content);
    setExamples(exp.examples);
    setImageUrl(exp.image_url ?? null);
    setAudioUrl(exp.audio_url ?? null);
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setContent("");
    setExamples("");
    setImageUrl(null);
    setAudioUrl(null);
  }

  async function saveExplanation(targetStatus: "draft" | "pending_review") {
    if (!lessonId) {
      toast.error("Please select a lesson.");
      return;
    }
    setSaving(true);
    try {
      const endpoint = editingId
        ? `/api/explanations/${editingId}`
        : "/api/explanations";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: lessonId,
          title,
          content,
          examples,
          image_url: imageUrl,
          audio_url: audioUrl,
          status: targetStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save explanation.");

      toast.success(
        targetStatus === "draft"
          ? "Draft saved."
          : "Explanation submitted for teacher review!"
      );
      resetForm();
      const refreshRes = await fetch("/api/explanations");
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        setExplanations(refreshed.explanations);
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleHelpful(id: string) {
    const res = await fetch(`/api/explanations/${id}/helpful`, {
      method: "POST",
    });
    if (!res.ok) return;
    const data = await res.json();
    setExplanations((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, user_voted: data.voted, helpful_count: data.helpful_count }
          : e
      )
    );
  }

  async function submitComment(id: string) {
    const text = (commentInputs[id] || "").trim();
    if (!text) return;
    const res = await fetch(`/api/explanations/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not post comment.");
      return;
    }
    setExplanations((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, comments: [...(e.comments ?? []), data.comment] }
          : e
      )
    );
    setCommentInputs((prev) => ({ ...prev, [id]: "" }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Explain to a Friend
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Write clear peer explanations with examples, images, or audio. Teachers
          review submissions before publishing to the class feed.
        </p>
      </div>

      <Tabs defaultValue="feed">
        <TabsList>
          <TabsTrigger value="feed">
            Approved Class Feed ({approvedFeed.length})
          </TabsTrigger>
          <TabsTrigger value="compose">
            {editingId ? "Edit Explanation" : "Write Explanation"}
          </TabsTrigger>
          <TabsTrigger value="mine">
            My Submissions ({myExplanations.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="feed" className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              aria-label="Filter approved explanations by lesson"
              value={filterLessonId}
              onChange={(e) => setFilterLessonId(e.target.value)}
              className="w-64"
            >
              <option value="">All lessons</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </Select>
          </div>

          {approvedFeed.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#64748B]">
                No approved peer explanations for this selection yet. Be the first
                to share one!
              </CardContent>
            </Card>
          ) : (
            <div className="grid lg:grid-cols-2 gap-5">
              {approvedFeed.map((exp) => (
                <Card key={exp.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Badge variant="teal">{exp.lesson_title}</Badge>
                      <span className="text-xs text-[#64748B]">
                        By {exp.author_name} · {formatDate(exp.created_at)}
                      </span>
                    </div>
                    <CardTitle className="text-lg pt-1">{exp.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                      {exp.content}
                    </p>
                    {exp.examples && (
                      <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs space-y-1">
                        <span className="font-semibold text-[#4338CA] block">
                          Examples
                        </span>
                        <p className="whitespace-pre-wrap text-[#0F172A]">
                          {exp.examples}
                        </p>
                      </div>
                    )}
                    {exp.image_url && (
                      <img
                        src={exp.image_url}
                        alt={exp.title}
                        className="max-h-56 rounded-lg border border-[#E2E8F0]"
                      />
                    )}
                    {exp.audio_url && (
                      <audio controls src={exp.audio_url} className="w-full" />
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                      <Button
                        type="button"
                        size="sm"
                        variant={exp.user_voted ? "secondary" : "outline"}
                        onClick={() => toggleHelpful(exp.id)}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Helpful ({exp.helpful_count})
                      </Button>
                      <span className="text-xs text-[#64748B] inline-flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5" />
                        {exp.comments?.length ?? 0} comments
                      </span>
                    </div>

                    {/* Comments */}
                    <div className="space-y-2 pt-2">
                      {(exp.comments ?? []).map((c) => (
                        <div
                          key={c.id}
                          className="rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#0F172A]">
                            {c.author_name}:{" "}
                          </span>
                          <span className="text-[#475569]">{c.content}</span>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <Input
                          value={commentInputs[exp.id] || ""}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({
                              ...prev,
                              [exp.id]: e.target.value,
                            }))
                          }
                          placeholder="Add an encouraging comment..."
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => submitComment(exp.id)}
                        >
                          Post
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="compose">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#14B8A6]" />
                {editingId ? "Revise your explanation" : "Explain a lesson in your own words"}
              </CardTitle>
              <CardDescription>
                Save as a draft anytime, or submit for teacher review to share
                with classmates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {lessons.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Join a class with lessons before publishing explanations.
                </p>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="exp-lesson">Lesson</Label>
                    <Select
                      id="exp-lesson"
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

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-title">Explanation title</Label>
                    <Input
                      id="exp-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Easy Memory Trick for Present Simple -es"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-content">Your explanation</Label>
                    <Textarea
                      id="exp-content"
                      rows={5}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Explain the idea clearly as if helping a friend..."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-examples">Examples</Label>
                    <Textarea
                      id="exp-examples"
                      rows={3}
                      value={examples}
                      onChange={(e) => setExamples(e.target.value)}
                      placeholder="Write 1-2 examples showing how it works..."
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <FileUploadButton
                      bucket="student-explanations"
                      accept="image/*"
                      label={imageUrl ? "Replace image" : "Upload image"}
                      onUploaded={(f) => setImageUrl(f.url)}
                    />
                    <FileUploadButton
                      bucket="student-explanations"
                      accept="audio/*"
                      label={audioUrl ? "Replace audio" : "Attach audio"}
                      onUploaded={(f) => setAudioUrl(f.url)}
                    />
                    {imageUrl && (
                      <Badge variant="teal">
                        <ImageIcon className="h-3 w-3" />
                        Image attached
                      </Badge>
                    )}
                    {audioUrl && (
                      <Badge variant="secondary">
                        <Music className="h-3 w-3" />
                        Audio attached
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => saveExplanation("draft")}
                    >
                      Save draft
                    </Button>
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={() => saveExplanation("pending_review")}
                    >
                      <Send className="h-4 w-4" />
                      Submit explanation for review
                    </Button>
                    {editingId && (
                      <Button type="button" variant="ghost" onClick={resetForm}>
                        Cancel edit
                      </Button>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mine" className="space-y-3">
          {myExplanations.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[#64748B]">
                You haven&apos;t created any explanations yet.
              </CardContent>
            </Card>
          ) : (
            myExplanations.map((exp) => (
              <Card key={exp.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{exp.lesson_title}</Badge>
                      <Badge
                        variant={
                          exp.status === "approved"
                            ? "success"
                            : exp.status === "pending_review"
                            ? "warning"
                            : exp.status === "rejected"
                            ? "error"
                            : "default"
                        }
                      >
                        {exp.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                    {(exp.status === "draft" || exp.status === "needs_revision") && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadForEdit(exp)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit in composer
                      </Button>
                    )}
                  </div>
                  <h4 className="font-semibold text-[#0F172A]">{exp.title}</h4>
                  <p className={cn("text-sm text-[#475569]")}>{exp.content}</p>
                  {exp.moderation_notes && (
                    <div className="rounded-lg bg-[#FEF3C7] px-3 py-2 text-xs text-[#78350F]">
                      <strong>Teacher review note:</strong> {exp.moderation_notes}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
