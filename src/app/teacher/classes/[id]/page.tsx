import { TeacherClassDetailClient } from "@/components/teacher/teacher-class-detail-client";
import { requireProfile } from "@/lib/auth/session";
import { getClassDetailForUser } from "@/lib/backend/classes-service";
import { listLessonsForClass } from "@/lib/backend/lessons-quizzes-service";

export default async function TeacherClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile("teacher");
  const { id } = await params;
  const [{ classroom, members }, lessons] = await Promise.all([
    getClassDetailForUser(profile, id),
    listLessonsForClass(profile, id),
  ]);

  return (
    <TeacherClassDetailClient
      classroom={classroom}
      initialMembers={members}
      initialLessons={lessons}
    />
  );
}
