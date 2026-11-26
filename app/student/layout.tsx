import { requireRole } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("STUDENT");
  return (
    <AppShell
      role="STUDENT"
      user={{ name: user.name, email: user.email, profileImage: user.profileImage }}
    >
      {children}
    </AppShell>
  );
}
