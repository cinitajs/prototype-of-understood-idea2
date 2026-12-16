import { Suspense } from "react";
import { StudentDifficultiesClient } from "@/components/student/student-difficulties-client";
import { requireProfile } from "@/lib/auth/session";
import { listClassesForUser } from "@/lib/backend/classes-service";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import { listDifficultyReports } from "@/lib/backend/student-services";

export default async function StudentDifficultiesPage() {
  const profile = await requireProfile("student");
  const [classes, lessons, reports] = await Promise.all([
    listClassesForUser(profile),
    listAllAccessibleLessons(profile),
    listDifficultyReports(profile),
  ]);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
      <StudentDifficultiesClient
        classes={classes}
        lessons={lessons}
        initialReports={reports}
      />
    </Suspense>
  );
}
