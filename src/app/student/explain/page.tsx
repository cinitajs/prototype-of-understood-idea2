import { Suspense } from "react";
import { StudentExplainClient } from "@/components/student/student-explain-client";
import { requireProfile } from "@/lib/auth/session";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import { listExplanations } from "@/lib/backend/student-services";

export default async function StudentExplainPage() {
  const profile = await requireProfile("student");
  const [lessons, explanations] = await Promise.all([
    listAllAccessibleLessons(profile),
    listExplanations(profile),
  ]);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
      <StudentExplainClient
        userId={profile.id}
        lessons={lessons}
        initialExplanations={explanations}
      />
    </Suspense>
  );
}
