import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { SettingsView } from "@/components/shared/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default async function TeacherSettingsPage() {
  await requireRole("TEACHER");
  return <SettingsView role="TEACHER" profileHref="/teacher/profile" />;
}
