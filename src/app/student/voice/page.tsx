import { Suspense } from "react";
import { StudentVoiceClient } from "@/components/student/student-voice-client";
import { requireProfile } from "@/lib/auth/session";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import { listOwnLessonFeedback } from "@/lib/backend/student-services";

export default async function StudentVoicePage() {
  const profile = await requireProfile("student");
  const [lessons, feedback] = await Promise.all([
    listAllAccessibleLessons(profile),
    listOwnLessonFeedback(profile),
  ]);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
      <StudentVoiceClient lessons={lessons} initialFeedback={feedback} />
    </Suspense>
  );
}
