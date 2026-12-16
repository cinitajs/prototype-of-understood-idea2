import { TeacherAlternativesClient } from "@/components/teacher/teacher-alternatives-client";
import { requireProfile } from "@/lib/auth/session";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import { listAlternativeExplanations } from "@/lib/backend/teacher-services";

export default async function TeacherAlternativesPage() {
  const profile = await requireProfile("teacher");
  const [lessons, items] = await Promise.all([
    listAllAccessibleLessons(profile),
    listAlternativeExplanations(profile),
  ]);

  return <TeacherAlternativesClient lessons={lessons} initialItems={items} />;
}
