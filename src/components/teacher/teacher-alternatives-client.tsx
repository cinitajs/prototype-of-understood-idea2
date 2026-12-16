"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Lightbulb, Plus } from "lucide-react";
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
import { formatDate } from "@/lib/utils";
import type { AlternativeExplanation, Lesson } from "@/types/domain";

export function TeacherAlternativesClient({
  lessons,
  initialItems,
}: {
  lessons: Lesson[];
  initialItems: AlternativeExplanation[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [lessonId, setLessonId] = useState(lessons[0]?.id || "");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [examples, setExamples] = useState("");
  const [practiceExercises, setPracticeExercises] = useState("");
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"none" | "image" | "video" | "audio">(
    "none"
  );
  const [saving, setSaving] = useState(false);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!lessonId) {
      toast.error("Please select a lesson.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/alternative-explanations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lesson_id: lessonId,
          title,
          content,
          examples,
          practice_exercises: practiceExercises,
          media_url: mediaUrl,
          media_type: mediaUrl ? mediaType : "none",
          status: "published",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not publish.");
      toast.success("Alternative explanation published and students notified!");
      setTitle("");
      setContent("");
      setExamples("");
      setPracticeExercises("");
      setMediaUrl(null);
      setMediaType("none");

      const listRes = await fetch("/api/alternative-explanations");
      if (listRes.ok) {
        const listJson = await listRes.json();
        setItems(listJson.alternativeExplanations);
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Alternative Explanations
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Create additional explanations, worked examples, media, and practice
          exercises whenever students struggle with a concept.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-[#14B8A6]" />
              Publish alternative explanation
            </CardTitle>
            <CardDescription>
              Published materials appear immediately in your students&apos; lesson
              view.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Create a lesson first before publishing alternative explanations.
              </p>
            ) : (
              <form onSubmit={handlePublish} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="alt-lesson">Target lesson</Label>
                  <Select
                    id="alt-lesson"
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
                  <Label htmlFor="alt-title">Title</Label>
                  <Input
                    id="alt-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Step-by-Step Guide to Doesn't vs. Don't"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alt-content">Written explanation</Label>
                  <Textarea
                    id="alt-content"
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Explain the idea from a fresh angle..."
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alt-examples">Additional examples</Label>
                  <Textarea
                    id="alt-examples"
                    rows={3}
                    value={examples}
                    onChange={(e) => setExamples(e.target.value)}
                    placeholder="Add contrasting right vs. wrong examples..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="alt-exercises">Practice exercises</Label>
                  <Textarea
                    id="alt-exercises"
                    rows={3}
                    value={practiceExercises}
                    onChange={(e) => setPracticeExercises(e.target.value)}
                    placeholder="Short self-check exercises for students..."
                  />
                </div>

                <div className="space-y-2">
                  <Label>Optional media (image, video, or audio)</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <FileUploadButton
                      bucket="lesson-resources"
                      accept="image/*,audio/*,video/*"
                      label={mediaUrl ? "Replace media" : "Upload media"}
                      onUploaded={(file) => {
                        setMediaUrl(file.url);
                        if (file.type.startsWith("image/")) setMediaType("image");
                        else if (file.type.startsWith("video/"))
                          setMediaType("video");
                        else if (file.type.startsWith("audio/"))
                          setMediaType("audio");
                      }}
                    />
                    {mediaUrl && (
                      <Badge variant="teal">Attached ({mediaType})</Badge>
                    )}
                  </div>
                </div>

                <Button type="submit" disabled={saving} className="w-full">
                  <Lightbulb className="h-4 w-4" />
                  {saving ? "Publishing..." : "Publish explanation"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          {items.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-[#64748B]">
                No alternative explanations published yet.
              </CardContent>
            </Card>
          ) : (
            items.map((item) => (
              <Card key={item.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant="teal">{item.lesson_title}</Badge>
                      <Badge variant="neutral">{item.class_name}</Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-[#64748B] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {item.view_count} views
                      </span>
                      <span>{formatDate(item.created_at)}</span>
                    </div>
                  </div>
                  <CardTitle className="text-lg pt-1">{item.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-[#334155] whitespace-pre-wrap">
                    {item.content}
                  </p>
                  {item.examples && (
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs">
                      <strong className="text-[#4338CA] block mb-1">
                        Examples
                      </strong>
                      <p className="whitespace-pre-wrap">{item.examples}</p>
                    </div>
                  )}
                  {item.practice_exercises && (
                    <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs">
                      <strong className="text-[#0F766E] block mb-1">
                        Practice Exercises
                      </strong>
                      <p className="whitespace-pre-wrap">
                        {item.practice_exercises}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
