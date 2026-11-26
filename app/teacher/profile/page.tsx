import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ProfileView } from "@/components/shared/profile-view";

export const metadata: Metadata = { title: "Profile" };

export default async function TeacherProfilePage() {
  const user = await requireRole("TEACHER");
  return <ProfileView user={user} />;
}
