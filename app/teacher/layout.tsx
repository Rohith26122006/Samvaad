import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("TEACHER");
  return (
    <AppShell
      role="TEACHER"
      user={{ name: user.name, email: user.email, profileImage: user.profileImage }}
    >
      {children}
    </AppShell>
  );
}
