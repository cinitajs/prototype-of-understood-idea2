import { Suspense } from "react";
import { StudentClassesClient } from "@/components/student/student-classes-client";
import { requireProfile } from "@/lib/auth/session";
import { listClassesForUser } from "@/lib/backend/classes-service";

export default async function StudentClassesPage() {
  const profile = await requireProfile("student");
  const classes = await listClassesForUser(profile);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading classes...</div>}>
      <StudentClassesClient initialClasses={classes} />
    </Suspense>
  );
}
