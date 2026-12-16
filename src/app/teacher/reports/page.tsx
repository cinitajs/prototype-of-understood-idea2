import { TeacherReportsClient } from "@/components/teacher/teacher-reports-client";
import { requireProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

export default async function TeacherReportsPage() {
  const profile = await requireProfile("teacher");
  const initialData = await getTeacherAnalyticsData(profile);

  return (
    <TeacherReportsClient
      initialData={initialData}
      teacherName={profile.full_name}
    />
  );
}
