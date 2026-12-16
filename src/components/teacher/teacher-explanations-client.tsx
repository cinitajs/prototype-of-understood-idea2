"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, RotateCcw, X } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import type { PeerExplanation } from "@/types/domain";

export function TeacherExplanationsClient({
  initialExplanations,
}: {
  initialExplanations: PeerExplanation[];
}) {
  const router = useRouter();
  const [explanations, setExplanations] = useState(initialExplanations);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function moderate(
    id: string,
    status: "approved" | "rejected" | "needs_revision"
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/explanations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          moderation_notes: notes[id] || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Moderation failed.");
      setExplanations((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                status,
                moderation_notes: notes[id] || e.moderation_notes,
              }
            : e
        )
      );
      toast.success(`Explanation marked as ${status.replace("_", " ")}.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to moderate.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Peer Explanations Review
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Approve, reject, or request modifications on student submissions from
          Explain to a Friend. Only approved explanations appear in the public
          class feed.
        </p>
      </div>

      {explanations.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-[#64748B]">
            No student explanations submitted yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {explanations.map((exp) => (
            <Card key={exp.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="default">{exp.author_name}</Badge>
                    <Badge variant="neutral">{exp.lesson_title}</Badge>
                    <Badge
                      variant={
                        exp.status === "approved"
                          ? "success"
                          : exp.status === "pending_review"
                          ? "warning"
                          : exp.status === "rejected"
                          ? "error"
                          : "secondary"
                      }
                    >
                      {exp.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    {formatDateTime(exp.created_at)}
                  </span>
                </div>
                <CardTitle className="text-lg pt-1">{exp.title}</CardTitle>
                <CardDescription>{exp.class_name}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-[#0F172A] whitespace-pre-wrap">
                  {exp.content}
                </p>
                {exp.examples && (
                  <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs">
                    <strong className="text-[#4338CA] block mb-1">
                      Student examples
                    </strong>
                    <p className="whitespace-pre-wrap">{exp.examples}</p>
                  </div>
                )}
                {exp.image_url && (
                  <img
                    src={exp.image_url}
                    alt={exp.title}
                    className="max-h-52 rounded-lg border border-[#E2E8F0]"
                  />
                )}
                {exp.audio_url && (
                  <audio controls src={exp.audio_url} className="w-full" />
                )}

                <div className="pt-2 border-t border-[#E2E8F0] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <Input
                    value={notes[exp.id] ?? exp.moderation_notes ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [exp.id]: e.target.value }))
                    }
                    placeholder="Optional moderation note for the student..."
                    className="flex-1"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busyId === exp.id}
                      onClick={() => moderate(exp.id, "approved")}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === exp.id}
                      onClick={() => moderate(exp.id, "needs_revision")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Request edits
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busyId === exp.id}
                      onClick={() => moderate(exp.id, "rejected")}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
