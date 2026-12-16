import { TeacherExplanationsClient } from "@/components/teacher/teacher-explanations-client";
import { requireProfile } from "@/lib/auth/session";
import { listExplanations } from "@/lib/backend/student-services";

export default async function TeacherExplanationsPage() {
  const profile = await requireProfile("teacher");
  const explanations = await listExplanations(profile);

  return <TeacherExplanationsClient initialExplanations={explanations} />;
}
