import { TeacherDashboardClient } from "@/components/teacher/teacher-dashboard-client";
import { requireProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

export default async function TeacherDashboardPage() {
  const profile = await requireProfile("teacher");
  const initialData = await getTeacherAnalyticsData(profile);

  return (
    <TeacherDashboardClient
      initialData={initialData}
      teacherName={profile.full_name}
    />
  );
}
