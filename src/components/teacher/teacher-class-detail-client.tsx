"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Paperclip,
  Plus,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  FileUploadButton,
  type UploadedFileMeta,
} from "@/components/shared/file-upload-button";
import { QrJoinCodeBox } from "@/components/shared/qr-join-code-box";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import type { ClassMember, ClassRoom, Lesson } from "@/types/domain";

export function TeacherClassDetailClient({
  classroom,
  initialMembers,
  initialLessons,
}: {
  classroom: ClassRoom;
  initialMembers: ClassMember[];
  initialLessons: Lesson[];
}) {
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [lessons, setLessons] = useState(initialLessons);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [attachments, setAttachments] = useState<UploadedFileMeta[]>([]);
  const [saving, setSaving] = useState(false);

  async function handleCreateLesson(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: classroom.id,
          title,
          description,
          content,
          is_published: isPublished,
          attachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create lesson.");
      setLessons((prev) => [data.lesson, ...prev]);
      setLessonModalOpen(false);
      setTitle("");
      setDescription("");
      setContent("");
      setAttachments([]);
      toast.success(`Lesson "${data.lesson.title}" created.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save lesson.");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublishLesson(lesson: Lesson) {
    const res = await fetch(`/api/lessons/${lesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_published: !lesson.is_published }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not update status.");
      return;
    }
    setLessons((prev) =>
      prev.map((l) =>
        l.id === lesson.id ? { ...l, is_published: !lesson.is_published } : l
      )
    );
    toast.success(
      lesson.is_published ? "Lesson unpublished." : "Lesson published to students."
    );
  }

  async function deleteLesson(lesson: Lesson) {
    if (!confirm(`Delete lesson "${lesson.title}"?`)) return;
    const res = await fetch(`/api/lessons/${lesson.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete lesson.");
      return;
    }
    setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
    toast.success("Lesson deleted.");
  }

  async function removeStudent(studentId: string, studentName: string) {
    if (!confirm(`Remove ${studentName} from ${classroom.name}?`)) return;
    const res = await fetch(
      `/api/classes/${classroom.id}/members/${studentId}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      toast.error("Could not remove student.");
      return;
    }
    setMembers((prev) => prev.filter((m) => m.student_id !== studentId));
    toast.success(`${studentName} removed from class.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/teacher/classes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to all classes
          </Link>
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {classroom.name}
            </h1>
            <Badge variant="default">{classroom.subject}</Badge>
            <Badge variant="neutral">{classroom.grade_level}</Badge>
          </div>
        </div>
        <Button onClick={() => setLessonModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Create lesson
        </Button>
      </div>

      <QrJoinCodeBox joinCode={classroom.join_code} />

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Lessons */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#4338CA]" />
              Class Lessons ({lessons.length})
            </CardTitle>
            <CardDescription>
              Manage lesson content, resources, and associated quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {lessons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center space-y-2">
                <p className="text-sm text-[#64748B]">
                  No lessons in this class yet.
                </p>
                <Button size="sm" onClick={() => setLessonModalOpen(true)}>
                  Create first lesson
                </Button>
              </div>
            ) : (
              lessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 space-y-3 bg-[#F8FAFC]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          variant={lesson.is_published ? "success" : "neutral"}
                        >
                          {lesson.is_published ? "Published" : "Draft"}
                        </Badge>
                        <span className="text-xs text-[#64748B]">
                          Updated {formatDate(lesson.updated_at)}
                        </span>
                      </div>
                      <h3 className="font-semibold text-[#0F172A]">
                        {lesson.title}
                      </h3>
                      {lesson.description && (
                        <p className="text-xs text-[#475569]">
                          {lesson.description}
                        </p>
                      )}
                    </div>
                    <Button size="sm" asChild>
                      <Link href={`/teacher/lessons/${lesson.id}`}>
                        Edit & Quizzes
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => togglePublishLesson(lesson)}
                    >
                      {lesson.is_published ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Publish lesson
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#DC2626] hover:bg-[#FEE2E2]"
                      onClick={() => deleteLesson(lesson)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Enrolled Students */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#14B8A6]" />
              Enrolled Students ({members.length})
            </CardTitle>
            <CardDescription>
              Students who joined using code{" "}
              <code className="font-mono font-semibold">{classroom.join_code}</code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                No students enrolled yet. Share your join code or QR code above.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-end">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="font-medium text-[#0F172A]">
                          {m.student?.full_name ?? "Student"}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {m.student?.student_identifier || m.student?.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-[#64748B]">
                        {formatDate(m.joined_at)}
                      </TableCell>
                      <TableCell className="text-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[#DC2626] hover:bg-[#FEE2E2]"
                          onClick={() =>
                            removeStudent(
                              m.student_id,
                              m.student?.full_name ?? "this student"
                            )
                          }
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Lesson Modal */}
      <Dialog open={lessonModalOpen} onOpenChange={setLessonModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create lesson in {classroom.name}</DialogTitle>
            <DialogDescription>
              Add structured learning content and optional attachments.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateLesson} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lesson-title">Lesson title</Label>
              <Input
                id="lesson-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Present Simple"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lesson-desc">Short description</Label>
              <Input
                id="lesson-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will students master in this lesson?"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lesson-content">Educational content</Label>
              <Textarea
                id="lesson-content"
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write clear explanations, grammar rules, and worked examples..."
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Educational attachments (images, PDF, audio, video)</Label>
                <FileUploadButton
                  bucket="lesson-resources"
                  label="Attach resource"
                  onUploaded={(file) => setAttachments((prev) => [...prev, file])}
                />
              </div>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att, idx) => (
                    <Badge key={idx} variant="neutral" className="gap-1.5">
                      <Paperclip className="h-3 w-3" />
                      <span>{att.name}</span>
                      <button
                        type="button"
                        className="text-[#DC2626] ms-1 cursor-pointer"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm font-medium text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] accent-[#4338CA]"
              />
              Publish lesson immediately to enrolled students
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLessonModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving lesson..." : "Save lesson"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
