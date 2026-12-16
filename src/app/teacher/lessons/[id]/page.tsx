import { TeacherLessonDetailClient } from "@/components/teacher/teacher-lesson-detail-client";
import { requireProfile } from "@/lib/auth/session";
import { getLessonDetail } from "@/lib/backend/lessons-quizzes-service";

export default async function TeacherLessonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile("teacher");
  const { id } = await params;
  const { lesson, quizzes } = await getLessonDetail(profile, id);

  return (
    <TeacherLessonDetailClient
      initialLesson={lesson}
      initialQuizzes={quizzes}
    />
  );
}
