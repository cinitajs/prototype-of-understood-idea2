import { Suspense } from "react";
import { TeacherStudentsClient } from "@/components/teacher/teacher-students-client";
import { requireProfile } from "@/lib/auth/session";
import { getTeacherAnalyticsData } from "@/lib/backend/teacher-services";

export default async function TeacherStudentsPage() {
  const profile = await requireProfile("teacher");
  const initialData = await getTeacherAnalyticsData(profile);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading...</div>}>
      <TeacherStudentsClient initialData={initialData} />
    </Suspense>
  );
}
