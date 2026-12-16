import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireProfile } from "@/lib/auth/session";
import { getClassDetailForUser } from "@/lib/backend/classes-service";
import { listLessonsForClass } from "@/lib/backend/lessons-quizzes-service";
import { listAlternativeExplanations } from "@/lib/backend/teacher-services";
import { formatDate } from "@/lib/utils";

export default async function StudentClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile("student");
  const { id } = await params;

  const [{ classroom }, lessons, altExplanations] = await Promise.all([
    getClassDetailForUser(profile, id),
    listLessonsForClass(profile, id),
    listAlternativeExplanations(profile, { classId: id }),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href="/student/classes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4338CA] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to my classes
        </Link>
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {classroom.name}
          </h1>
          <Badge variant="default">{classroom.subject}</Badge>
          <Badge variant="neutral">{classroom.grade_level}</Badge>
        </div>
        <p className="text-sm text-[#64748B]">
          Instructor: {classroom.teacher_name}
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#4338CA]" />
              Published Lessons ({lessons.length})
            </CardTitle>
            <CardDescription>
              Read lesson materials, check your understanding, and take quizzes.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {lessons.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                Your teacher hasn&apos;t published any lessons in this class yet.
              </p>
            ) : (
              lessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span className="text-xs text-[#64748B]">
                      {formatDate(lesson.created_at)}
                    </span>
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
                    <Link href={`/student/lessons/${lesson.id}`}>
                      Open lesson
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[#14B8A6]" />
              Alternative Explanations ({altExplanations.length})
            </CardTitle>
            <CardDescription>
              Extra teacher-published explanations and practice exercises.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {altExplanations.length === 0 ? (
              <p className="text-sm text-[#64748B] py-4">
                No extra explanations posted for this class yet.
              </p>
            ) : (
              altExplanations.map((alt) => (
                <Link
                  key={alt.id}
                  href={`/student/lessons/${alt.lesson_id}`}
                  className="block rounded-xl border border-[#E2E8F0] p-3.5 hover:bg-[#F8FAFC]"
                >
                  <Badge variant="teal">{alt.lesson_title}</Badge>
                  <h4 className="font-semibold text-sm text-[#0F172A] mt-1.5">
                    {alt.title}
                  </h4>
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
