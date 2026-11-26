import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import { ROLE_HOME } from "@/lib/constants";
import { Logo } from "@/components/shared/logo";
import { RoleSelector } from "./role-selector";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const existing = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (existing) redirect(ROLE_HOME[existing.role]);

  const clerkUser = await currentUser();
  const firstName = clerkUser?.firstName;

  return (
    <div className="relative flex min-h-dvh flex-col items-center px-4 py-10">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-x-0 top-0 h-96" />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[-120px] h-80 w-[560px] -translate-x-1/2 rounded-full bg-glow/20 blur-[110px]"
      />
      <div className="relative z-10 flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-8">
        <Logo />
        <div className="text-center">
          <h1 className="text-3xl font-bold sm:text-4xl">
            {firstName ? `Welcome, ${firstName}!` : "Welcome!"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            How will you be using Classroom Assistant?
          </p>
        </div>
        <RoleSelector />
      </div>
    </div>
  );
}
