"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { BrandMark } from "@/components/layout/brand-mark";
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
import { loginSchema } from "@/lib/validation";

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Sign in failed.");
      }
      toast.success(`Welcome back, ${data.profile.full_name}`);
      const target =
        data.profile.role === "teacher"
          ? "/teacher/dashboard"
          : "/student/dashboard";
      router.push(target);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(email: string) {
    setValue("email", email);
    setValue("password", "DemoPass123!");
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex justify-center">
          <BrandMark />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Sign in to UNDERSTOOD</CardTitle>
            <CardDescription>
              Access your student or teacher workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@school.edu"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-[#DC2626]">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/reset-password"
                    className="text-xs font-semibold text-[#4338CA] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-[#DC2626]">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in to workspace"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[#4338CA]" />
                  Isolated Demo Accounts
                </span>
                <Badge variant="neutral">Present Simple Sample</Badge>
              </div>
              <p className="text-xs text-[#64748B]">
                Click a role below to fill demo credentials (password:{" "}
                <code className="font-mono">DemoPass123!</code>):
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fillDemo("demo.teacher@understood.edu")}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Demo Teacher
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fillDemo("demo.youssef@understood.edu")}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Demo Student
                </Button>
              </div>
            </div>

            <p className="text-center text-sm text-[#64748B]">
              New to UNDERSTOOD?{" "}
              <Link
                href="/register"
                className="font-semibold text-[#4338CA] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
