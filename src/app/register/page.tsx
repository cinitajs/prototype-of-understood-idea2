"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { registerSchema } from "@/lib/validation";

type RegisterValues = z.infer<typeof registerSchema>;

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole =
    searchParams.get("role") === "teacher" ? "teacher" : "student";

  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: initialRole,
      full_name: "",
      email: "",
      password: "",
      student_identifier: "",
      subject: "",
    },
  });

  const selectedRole = watch("role");

  async function onSubmit(values: RegisterValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed.");
      }

      if (data.needsEmailConfirmation) {
        toast.success("Account created! Check your email to confirm, then sign in.");
        router.push("/login");
        return;
      }

      toast.success("Account created! Welcome to UNDERSTOOD.");
      router.push(
        values.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Create your account</CardTitle>
        <CardDescription>
          Choose whether you are joining as a student or a teacher.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setValue("role", "student")}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-start transition-colors cursor-pointer",
                selectedRole === "student"
                  ? "border-[#4338CA] bg-[#E3DFFF]/40 text-[#1F00A4]"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              )}
            >
              <GraduationCap className="h-5 w-5" />
              <span className="text-sm font-semibold">Student</span>
              <span className="text-xs opacity-80">
                Join classes & share learning
              </span>
            </button>

            <button
              type="button"
              onClick={() => setValue("role", "teacher")}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-start transition-colors cursor-pointer",
                selectedRole === "teacher"
                  ? "border-[#4338CA] bg-[#E3DFFF]/40 text-[#1F00A4]"
                  : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
              )}
            >
              <BookOpen className="h-5 w-5" />
              <span className="text-sm font-semibold">Teacher</span>
              <span className="text-xs opacity-80">
                Manage classes & insights
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              placeholder={
                selectedRole === "teacher" ? "Ms. Layla Mansour" : "Tariq Al-Zahrani"
              }
              {...register("full_name")}
            />
            {errors.full_name && (
              <p className="text-xs text-[#DC2626]">{errors.full_name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@school.edu"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-[#DC2626]">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Minimum 8 characters"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-[#DC2626]">{errors.password.message}</p>
            )}
          </div>

          {selectedRole === "student" ? (
            <div className="space-y-1.5">
              <Label htmlFor="student_identifier">
                Student identifier (optional)
              </Label>
              <Input
                id="student_identifier"
                placeholder="e.g. STD-2026-014"
                {...register("student_identifier")}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="subject">Primary subject (optional)</Label>
              <Input
                id="subject"
                placeholder="e.g. English Grammar, Mathematics"
                {...register("subject")}
              />
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting
              ? "Creating account..."
              : `Create ${selectedRole === "teacher" ? "Teacher" : "Student"} Account`}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="text-center text-sm text-[#64748B]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#4338CA] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <Suspense fallback={<div className="text-center text-sm text-[#64748B]">Loading form...</div>}>
          <RegisterForm />
        </Suspense>
      </div>
    </div>
  );
}
