import { AppShell } from "@/components/layout/app-shell";
import { requireProfile } from "@/lib/auth/session";
import { getBackendMode } from "@/lib/supabase/config";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile("student");
  const mode = getBackendMode();

  return (
    <AppShell profile={profile} backendMode={mode}>
      {children}
    </AppShell>
  );
}
