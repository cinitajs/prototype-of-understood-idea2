import { AppShell } from "@/components/layout/app-shell";
import { requireProfile } from "@/lib/auth/session";
import { getBackendMode } from "@/lib/supabase/config";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile("teacher");
  const mode = getBackendMode();

  return (
    <AppShell profile={profile} backendMode={mode}>
      {children}
    </AppShell>
  );
}
