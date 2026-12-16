"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  BookOpen,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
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
import { Input, Label } from "@/components/ui/input";
import type { ClassRoom } from "@/types/domain";

export function TeacherClassesClient({
  initialClasses,
}: {
  initialClasses: ClassRoom[];
}) {
  const router = useRouter();
  const [classes, setClasses] = useState<ClassRoom[]>(initialClasses);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);

  const [name, setName] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [subject, setSubject] = useState("");
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setName("");
    setGradeLevel("");
    setSubject("");
    setCreateOpen(true);
  }

  function openEdit(c: ClassRoom) {
    setEditingClass(c);
    setName(c.name);
    setGradeLevel(c.grade_level);
    setSubject(c.subject);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, grade_level: gradeLevel, subject }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create class.");
      setClasses((prev) => [data.classroom, ...prev]);
      setCreateOpen(false);
      toast.success(`Class "${data.classroom.name}" created with code ${data.classroom.join_code}.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create class.");
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/classes/${editingClass.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, grade_level: gradeLevel, subject }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setClasses((prev) =>
        prev.map((c) =>
          c.id === editingClass.id ? { ...c, ...data.classroom } : c
        )
      );
      setEditingClass(null);
      toast.success("Class updated.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update class.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(c: ClassRoom) {
    const res = await fetch(`/api/classes/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: !c.is_archived }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not update class.");
      return;
    }
    setClasses((prev) =>
      prev.map((item) =>
        item.id === c.id ? { ...item, is_archived: !c.is_archived } : item
      )
    );
    toast.success(c.is_archived ? "Class restored." : "Class archived.");
  }

  async function regenerateCode(c: ClassRoom) {
    const res = await fetch(`/api/classes/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ regenerate_code: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Could not regenerate code.");
      return;
    }
    setClasses((prev) =>
      prev.map((item) =>
        item.id === c.id ? { ...item, join_code: data.classroom.join_code } : item
      )
    );
    toast.success(`New join code generated: ${data.classroom.join_code}`);
  }

  async function handleDelete(c: ClassRoom) {
    if (!confirm(`Delete "${c.name}" and all its lessons/quizzes?`)) return;
    const res = await fetch(`/api/classes/${c.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Could not delete class.");
      return;
    }
    setClasses((prev) => prev.filter((item) => item.id !== c.id));
    toast.success("Class deleted.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Classes & Lessons
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Create classes, share join codes or QR codes, manage rosters, and
            publish lessons.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Create new class
        </Button>
      </div>

      {classes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <BookOpen className="h-10 w-10 text-[#4338CA] mx-auto" />
            <h3 className="font-display text-lg font-semibold">
              No classes created yet
            </h3>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Create your first class to generate a join code and QR code for
              your students.
            </p>
            <Button onClick={openCreate}>Create first class</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          {classes.map((c) => (
            <Card key={c.id} className={c.is_archived ? "opacity-75" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="default">{c.subject}</Badge>
                      <Badge variant="neutral">{c.grade_level}</Badge>
                      {c.is_archived && <Badge variant="warning">Archived</Badge>}
                    </div>
                    <CardTitle className="text-xl pt-1">{c.name}</CardTitle>
                    <CardDescription className="flex items-center gap-4 pt-1">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="h-3.5 w-3.5" />
                        {c.student_count ?? 0} students
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <BookOpen className="h-3.5 w-3.5" />
                        {c.lesson_count ?? 0} lessons
                      </span>
                    </CardDescription>
                  </div>
                  <Button size="sm" asChild>
                    <Link href={`/teacher/classes/${c.id}`}>
                      Open class
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <QrJoinCodeBox joinCode={c.join_code} compact />

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEdit(c)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => regenerateCode(c)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    New code
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toggleArchive(c)}
                  >
                    {c.is_archived ? (
                      <>
                        <ArchiveRestore className="h-3.5 w-3.5" />
                        Restore
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-[#DC2626] hover:bg-[#FEE2E2] hover:text-[#7F1D1D]"
                    onClick={() => handleDelete(c)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Class Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new class</DialogTitle>
            <DialogDescription>
              A unique join code and QR code will be generated automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="class-name">Class name</Label>
              <Input
                id="class-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. English Foundations — 7B"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-grade">Grade level</Label>
              <Input
                id="class-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                placeholder="e.g. Grade 7"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="class-subject">Subject</Label>
              <Input
                id="class-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. English Grammar"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating class..." : "Create class"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Class Dialog */}
      <Dialog
        open={Boolean(editingClass)}
        onOpenChange={(open) => !open && setEditingClass(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit class details</DialogTitle>
            <DialogDescription>
              Update your class name, grade level, or subject.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-name">Class name</Label>
              <Input
                id="edit-class-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-grade">Grade level</Label>
              <Input
                id="edit-class-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-class-subject">Subject</Label>
              <Input
                id="edit-class-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingClass(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
