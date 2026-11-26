import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { SettingsView } from "@/components/shared/settings-view";

export const metadata: Metadata = { title: "Settings" };

export default async function StudentSettingsPage() {
  await requireRole("STUDENT");
  return <SettingsView role="STUDENT" profileHref="/student/profile" />;
}
