import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  FileSpreadsheet,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Mic,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentProfile } from "@/lib/auth/session";

const STUDENT_SERVICES = [
  {
    title: "I Don't Understand",
    description:
      "Tell your teacher which exact part of the lesson didn't click—private from classmates, actionable for support.",
    icon: HelpCircle,
    tone: "bg-[#FEF3C7] text-[#D97706]",
  },
  {
    title: "Explain to a Friend",
    description:
      "Teach the lesson in your own words with examples, images, or audio. Teacher-reviewed before sharing with class.",
    icon: Sparkles,
    tone: "bg-[#CCFBF1] text-[#0F766E]",
  },
  {
    title: "Let's Collaborate",
    description:
      "Ask lesson-focused questions, discuss ideas with classmates, and learn from teacher-highlighted answers.",
    icon: MessageSquare,
    tone: "bg-[#D8E2FF] text-[#3B82F6]",
  },
  {
    title: "My Learning Voice",
    description:
      "Share private feedback on lesson clarity, pacing, and what helps you learn best.",
    icon: Mic,
    tone: "bg-[#E3DFFF] text-[#4338CA]",
  },
];

const TEACHER_SERVICES = [
  {
    title: "Understand Your Students",
    description:
      "Compare quiz outcomes, self-assessments, difficulty reports, and repeated questions in one evidence-first view.",
    icon: Users,
  },
  {
    title: "Review Your Teaching",
    description:
      "Explore anonymous, aggregated feedback on clarity, teaching pace, and preferred learning methods.",
    icon: BarChart3,
  },
  {
    title: "Alternative Explanations",
    description:
      "Publish targeted explanations, worked examples, media, and practice exercises right where confusion appears.",
    icon: Lightbulb,
  },
  {
    title: "Class Reports",
    description:
      "Generate real-data participation, quiz mastery, alert summaries, and printable or CSV-exportable reports.",
    icon: FileSpreadsheet,
  },
];

export default async function LandingPage() {
  const { profile } = await getCurrentProfile();
  const dashboardHref =
    profile?.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandMark />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]">
            <a href="#student-services" className="hover:text-[#4338CA]">
              For Students
            </a>
            <a href="#teacher-services" className="hover:text-[#4338CA]">
              For Teachers
            </a>
            <a href="#rule-engine" className="hover:text-[#4338CA]">
              Learning Analysis
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            {profile ? (
              <Button asChild>
                <Link href={dashboardHref}>
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="outline" asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <Badge variant="default" className="px-3 py-1">
                Educational Comprehension Platform
              </Badge>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-tight">
                Understanding is more than saying{" "}
                <span className="text-[#4338CA]">YES.</span>
              </h1>
              <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl">
                UNDERSTOOD connects teachers and students around real comprehension
                evidence. Students gain safe channels to ask for help, teach peers,
                and voice how they learn; teachers discover exactly where
                misconceptions form and respond with targeted explanations.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" asChild>
                  <Link href="/register?role=teacher">
                    Start as a Teacher
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/register?role=student">Join as a Student</Link>
                </Button>
                <Button size="lg" variant="ghost" asChild>
                  <Link href="/login">Sign in to demo</Link>
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-medium text-[#64748B]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#059669]" />
                  Private student difficulty reports & feedback
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpenCheck className="h-4 w-4 text-[#4338CA]" />
                  Auto-graded quizzes + self-assessment checks
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="rounded-2xl border-[#E2E8F0] overflow-hidden">
                <CardHeader className="bg-[#F1F5F9] border-b border-[#E2E8F0] pb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#475569]">
                      Live Evidence Preview
                    </span>
                    <Badge variant="warning">Possible difficulty detected</Badge>
                  </div>
                  <CardTitle className="text-base mt-1">
                    Present Simple — Comprehension Mismatch
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#E2E8F0] p-3 bg-[#F8FAFC]">
                      <span className="text-xs text-[#64748B] block">
                        Self-Assessment
                      </span>
                      <span className="text-sm font-semibold text-[#059669]">
                        &ldquo;I understand completely&rdquo;
                      </span>
                    </div>
                    <div className="rounded-lg border border-[#E2E8F0] p-3 bg-[#F8FAFC]">
                      <span className="text-xs text-[#64748B] block">
                        Quiz Average (2 attempts)
                      </span>
                      <span className="text-sm font-bold text-[#DC2626] tabular-nums">
                        38% (5 mistakes)
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs text-[#475569]">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#4338CA] shrink-0 mt-0.5" />
                      <span>
                        <strong>Rule Hit:</strong> Repeated incorrect answers on{" "}
                        <em>doesn&apos;t + verb</em> rule
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#4338CA] shrink-0 mt-0.5" />
                      <span>
                        <strong>Rule Hit:</strong> Student requested rule application help
                        and asked 2 related questions
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#E3DFFF]/50 border border-[#E3DFFF] p-3 text-xs text-[#1F00A4]">
                    <strong>Suggested Intervention:</strong> Publish a worked example
                    comparing Group A vs. Group B verbs, then assign a short check.
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Student Services */}
        <section
          id="student-services"
          className="border-t border-[#E2E8F0] bg-white py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <Badge variant="teal">For Students</Badge>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                Four supportive ways to express and deepen understanding
              </h2>
              <p className="text-sm sm:text-base text-[#64748B]">
                Students never need to feel embarrassed asking for help—private
                confusion signals stay between student and teacher, while peer
                explanations and collaboration build shared mastery.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {STUDENT_SERVICES.map((svc) => {
                const Icon = svc.icon;
                return (
                  <Card key={svc.title} className="h-full">
                    <CardHeader className="pb-3">
                      <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center mb-3 ${svc.tone}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{svc.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {svc.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Teacher Services */}
        <section id="teacher-services" className="py-14 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <Badge variant="default">For Teachers</Badge>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              Four evidence-driven tools to guide every classroom
            </h2>
            <p className="text-sm sm:text-base text-[#64748B]">
              Every metric is calculated directly from real class enrollments,
              quizzes, self-assessments, difficulty reports, and lesson feedback.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TEACHER_SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <Card key={svc.title} className="h-full">
                  <CardHeader className="pb-3">
                    <div className="h-10 w-10 rounded-xl bg-[#E3DFFF] text-[#4338CA] flex items-center justify-center mb-3">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="text-base">{svc.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {svc.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Rule Engine Callout */}
        <section
          id="rule-engine"
          className="border-t border-[#E2E8F0] bg-white py-14"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <Card className="bg-[#F8FAFC] border-[#E2E8F0] p-6 sm:p-8">
              <div className="grid lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <Badge variant="secondary">Transparent Rule-Based Analysis</Badge>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Evidence-backed recommendations, never opaque labels
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    UNDERSTOOD never flags a student from a single wrong answer. Our
                    transparent rule engine looks for converging evidence across
                    multiple quiz attempts, self-reported understanding mismatches,
                    difficulty reports, and repeated lesson questions—giving teachers
                    clear reasons and practical teaching interventions.
                  </p>
                </div>
                <div className="lg:col-span-4 flex lg:justify-end">
                  <Button size="lg" asChild>
                    <Link href="/register">
                      Create Free Account
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>UNDERSTOOD Educational SaaS Platform</span>
          <span>Built with Next.js, TypeScript, Tailwind CSS & Supabase</span>
        </div>
      </footer>
    </div>
  );
}
