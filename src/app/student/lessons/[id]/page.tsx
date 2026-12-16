import { StudentLessonClient } from "@/components/student/student-lesson-client";
import { requireProfile } from "@/lib/auth/session";
import { getLessonDetail } from "@/lib/backend/lessons-quizzes-service";
import { listAlternativeExplanations } from "@/lib/backend/teacher-services";

export default async function StudentLessonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile("student");
  const { id } = await params;

  const [{ lesson, quizzes }, altExplanations] = await Promise.all([
    getLessonDetail(profile, id),
    listAlternativeExplanations(profile, { lessonId: id }),
  ]);

  return (
    <StudentLessonClient
      lesson={lesson}
      quizzes={quizzes}
      altExplanations={altExplanations}
    />
  );
}
