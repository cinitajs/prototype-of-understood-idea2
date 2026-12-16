import { TeacherClassesClient } from "@/components/teacher/teacher-classes-client";
import { requireProfile } from "@/lib/auth/session";
import { listClassesForUser } from "@/lib/backend/classes-service";

export default async function TeacherClassesPage() {
  const profile = await requireProfile("teacher");
  const classes = await listClassesForUser(profile);

  return <TeacherClassesClient initialClasses={classes} />;
}
