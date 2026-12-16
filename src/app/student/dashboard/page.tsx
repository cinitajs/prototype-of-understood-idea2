import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  Mic,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { requireProfile } from "@/lib/auth/session";
import { getStudentDashboardData } from "@/lib/backend/student-dashboard";
import { formatDate } from "@/lib/utils";

export default async function StudentDashboardPage() {
  const profile = await requireProfile("student");
  const data = await getStudentDashboardData(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Welcome back, {profile.full_name}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Track your classes, check your real understanding, and get support
            whenever a concept feels unclear.
          </p>
        </div>
        <Button asChild>
          <Link href="/student/classes">
            Join or view classes
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Enrolled Classes"
          value={data.classes.length}
          helper="Active classrooms"
          icon={BookOpen}
          tone="indigo"
        />
        <StatCard
          label="Published Lessons"
          value={data.lessons.length}
          helper="Ready to study"
          icon={ClipboardList}
          tone="blue"
        />
        <StatCard
          label="Quiz Attempts"
          value={data.recentAttempts.length}
          helper={
            data.avgScore !== null ? `${data.avgScore}% average score` : "No quizzes yet"
          }
          icon={Trophy}
          tone="teal"
        />
        <StatCard
          label="My Support & Voice"
          value={data.myReports.length + data.myFeedbackCount}
          helper={`${data.myReports.length} reports · ${data.myFeedbackCount} feedback`}
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      {/* Four Main Student Services */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#0F172A]">
          Your four UNDERSTOOD services
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/student/difficulties" className="group">
            <Card className="h-full transition-colors group-hover:border-[#D97706]">
              <CardHeader className="pb-2">
                <div className="h-9 w-9 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center mb-2">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">I Don&apos;t Understand</CardTitle>
                <CardDescription>
                  Report a specific difficulty privately to your teacher.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/student/explain" className="group">
            <Card className="h-full transition-colors group-hover:border-[#14B8A6]">
              <CardHeader className="pb-2">
                <div className="h-9 w-9 rounded-lg bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center mb-2">
                  <Sparkles className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Explain to a Friend</CardTitle>
                <CardDescription>
                  Publish a peer explanation with examples or media.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/student/collaborate" className="group">
            <Card className="h-full transition-colors group-hover:border-[#3B82F6]">
              <CardHeader className="pb-2">
                <div className="h-9 w-9 rounded-lg bg-[#D8E2FF] text-[#3B82F6] flex items-center justify-center mb-2">
                  <MessageSquare className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">Let&apos;s Collaborate</CardTitle>
                <CardDescription>
                  Ask lesson questions and answer classmates.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/student/voice" className="group">
            <Card className="h-full transition-colors group-hover:border-[#4338CA]">
              <CardHeader className="pb-2">
                <div className="h-9 w-9 rounded-lg bg-[#E3DFFF] text-[#4338CA] flex items-center justify-center mb-2">
                  <Mic className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">My Learning Voice</CardTitle>
                <CardDescription>
                  Share private feedback on lesson clarity and pace.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </div>

      {/* Lessons, Quizzes & Alternative Explanations */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Published Lessons & Quizzes</CardTitle>
              <CardDescription>
                Open a lesson to check understanding or start a quiz.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/student/classes">All classes</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.lessons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#475569]">
                  You haven&apos;t joined a class with published lessons yet.
                </p>
                <Button size="sm" asChild>
                  <Link href="/student/classes">Enter a class join code</Link>
                </Button>
              </div>
            ) : (
              data.lessons.slice(0, 5).map((lesson) => {
                const lessonQuizzes = data.availableQuizzes.filter(
                  (q) => q.lesson_id === lesson.id
                );
                return (
                  <div
                    key={lesson.id}
                    className="rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="neutral">{lesson.class_name}</Badge>
                        <span className="text-xs text-[#64748B]">
                          {formatDate(lesson.created_at)}
                        </span>
                      </div>
                      <p className="font-semibold text-[#0F172A] truncate">
                        {lesson.title}
                      </p>
                      <p className="text-xs text-[#64748B] line-clamp-1">
                        {lesson.description || "Open lesson to read content and take quizzes."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/student/lessons/${lesson.id}`}>
                          Study lesson
                        </Link>
                      </Button>
                      {lessonQuizzes[0] && (
                        <Button size="sm" asChild>
                          <Link href={`/student/quizzes/${lessonQuizzes[0].id}`}>
                            Take quiz
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[#14B8A6]" />
              Alternative Explanations
            </CardTitle>
            <CardDescription>
              Extra teacher guides published to clarify tricky topics.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.altExplanations.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                No alternative explanations published for your classes yet.
              </p>
            ) : (
              data.altExplanations.slice(0, 4).map((alt) => (
                <Link
                  key={alt.id}
                  href={`/student/lessons/${alt.lesson_id}`}
                  className="block rounded-xl border border-[#E2E8F0] p-3.5 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="teal">{alt.lesson_title}</Badge>
                    <span className="text-[11px] text-[#64748B]">
                      {formatDate(alt.created_at)}
                    </span>
                  </div>
                  <p className="font-semibold text-sm text-[#0F172A] mt-1.5">
                    {alt.title}
                  </p>
                  <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                    {alt.content}
                  </p>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
