import { TeacherTeachingClient } from "@/components/teacher/teacher-teaching-client";
import { requireProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

export default async function TeacherTeachingPage() {
  const profile = await requireProfile("teacher");
  const initialData = await getTeacherAnalyticsData(profile);

  return <TeacherTeachingClient initialData={initialData} />;
}
