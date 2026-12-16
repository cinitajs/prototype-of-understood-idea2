"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Camera,
  DoorOpen,
  KeyRound,
  X,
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
import { Input, Label } from "@/components/ui/input";
import type { ClassRoom } from "@/types/domain";

export function StudentClassesClient({
  initialClasses,
}: {
  initialClasses: ClassRoom[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [classes, setClasses] = useState(initialClasses);
  const [joinCode, setJoinCode] = useState(searchParams.get("code") || "");
  const [joining, setJoining] = useState(false);

  // QR Camera scanning when supported by browser BarcodeDetector
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const codeParam = searchParams.get("code");
    if (codeParam) setJoinCode(codeParam.toUpperCase());
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const res = await fetch("/api/classes/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ join_code: joinCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not join class.");

      setClasses((prev) => {
        if (prev.some((c) => c.id === data.classroom.id)) return prev;
        return [data.classroom, ...prev];
      });
      setJoinCode("");
      toast.success(`Joined "${data.classroom.name}"!`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid class code.");
    } finally {
      setJoining(false);
    }
  }

  async function handleLeave(c: ClassRoom) {
    if (!confirm(`Leave "${c.name}"?`)) return;
    const res = await fetch(`/api/classes/${c.id}/leave`, { method: "POST" });
    if (!res.ok) {
      toast.error("Could not leave class.");
      return;
    }
    setClasses((prev) => prev.filter((item) => item.id !== c.id));
    toast.success(`Left "${c.name}".`);
    router.refresh();
  }

  async function startQrScan() {
    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      toast.info(
        "Direct camera QR scanning is not supported in this browser. Enter the 6-character class code manually."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          // @ts-expect-error BarcodeDetector is experimental in standard DOM lib
          const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
          const scanLoop = async () => {
            if (!streamRef.current || !videoRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0) {
                const raw = String(codes[0].rawValue || "");
                const match = raw.match(/code=([A-Z0-9]+)/i);
                const extracted = match ? match[1] : raw.trim();
                setJoinCode(extracted.toUpperCase());
                stopQrScan();
                toast.success(`QR scanned: ${extracted.toUpperCase()}`);
                return;
              }
            } catch {
              // ignore frame errors
            }
            if (streamRef.current) {
              requestAnimationFrame(scanLoop);
            }
          };
          requestAnimationFrame(scanLoop);
        }
      }, 100);
    } catch {
      toast.error("Camera permission denied or unavailable.");
      stopQrScan();
    }
  }

  function stopQrScan() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          My Classes & Lessons
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Join a classroom using your teacher&apos;s code or QR code, then explore
          lessons and quizzes.
        </p>
      </div>

      {/* Join by Code Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-5 w-5 text-[#4338CA]" />
            Join a new class
          </CardTitle>
          <CardDescription>
            Ask your teacher for their 6-character code (demo code:{" "}
            <code className="font-mono font-semibold text-[#4338CA]">ENG7A9</code>
            ).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleJoin}
            className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="join-code">Class join code</Label>
              <Input
                id="join-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter code e.g. ENG7A9"
                className="font-mono uppercase tracking-wider"
                required
              />
            </div>
            <Button type="submit" disabled={joining}>
              {joining ? "Joining class..." : "Join class"}
            </Button>
            <Button type="button" variant="outline" onClick={startQrScan}>
              <Camera className="h-4 w-4" />
              Scan QR
            </Button>
          </form>

          {scanning && (
            <div className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A]">
                  Point camera at class QR code
                </span>
                <Button size="sm" variant="ghost" onClick={stopQrScan}>
                  <X className="h-4 w-4" />
                  Stop camera
                </Button>
              </div>
              <video
                ref={videoRef}
                className="w-full max-w-sm rounded-lg border border-[#E2E8F0] bg-black"
                muted
                playsInline
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Enrolled Classes */}
      {classes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <BookOpen className="h-10 w-10 text-[#64748B] mx-auto" />
            <p className="font-semibold text-[#0F172A]">
              You are not enrolled in any classes yet
            </p>
            <p className="text-sm text-[#64748B]">
              Enter your teacher&apos;s join code above to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {classes.map((c) => (
            <Card key={c.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <Badge variant="default">{c.subject}</Badge>
                  <Badge variant="neutral">{c.grade_level}</Badge>
                </div>
                <CardTitle>{c.name}</CardTitle>
                <CardDescription>
                  Teacher: {c.teacher_name || "Instructor"} ·{" "}
                  <span className="tabular-nums">{c.lesson_count ?? 0}</span>{" "}
                  published lessons
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2 pt-0">
                <Button size="sm" asChild>
                  <Link href={`/student/classes/${c.id}`}>
                    Open class
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-[#64748B]"
                  onClick={() => handleLeave(c)}
                >
                  <DoorOpen className="h-3.5 w-3.5" />
                  Leave
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
