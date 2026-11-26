import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { ROLE_HOME } from "@/lib/constants";

/** Returns the DB user for the signed-in Clerk user, or null (signed out OR not onboarded). */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const { userId } = await auth();
  if (!userId) return null;
  return db.user.findUnique({ where: { clerkUserId: userId } });
});

/** Redirects to /sign-in (signed out) or /onboarding (no DB user yet). */
export async function requireUser(): Promise<User> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await getCurrentUser();
  if (!user) redirect("/onboarding");
  return user;
}

/** Redirects to the user's own dashboard if the role is wrong. */
export async function requireRole(role: "STUDENT" | "TEACHER"): Promise<User> {
  const user = await requireUser();
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  return user;
}
