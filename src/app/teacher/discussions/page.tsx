import { Suspense } from "react";
import { CollaborateClient } from "@/components/shared/collaborate-client";
import { requireProfile } from "@/lib/auth/session";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import { listDiscussions } from "@/lib/backend/student-services";

export default async function TeacherDiscussionsPage() {
  const profile = await requireProfile("teacher");
  const [lessons, questions] = await Promise.all([
    listAllAccessibleLessons(profile),
    listDiscussions(profile),
  ]);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
      <CollaborateClient
        role="teacher"
        lessons={lessons}
        initialQuestions={questions}
      />
    </Suspense>
  );
}
