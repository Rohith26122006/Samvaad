"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth, currentUser } from "@clerk/nextjs/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { ROLE_HOME } from "@/lib/constants";

const onboardingSchema = z.object({
  role: z.enum(["STUDENT", "TEACHER"], { message: "Please choose a role." }),
});

/**
 * Creates the DB user exactly once. If a DB user already exists the role is NEVER
 * changed: the caller is simply redirected to their dashboard.
 * Returns { error } on failure; on success it redirects (never returns).
 */
export async function completeOnboarding(input: {
  role: string;
}): Promise<{ error: string }> {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const existing = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (existing) redirect(ROLE_HOME[existing.role]);

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please choose a role." };
  }
  const { role } = parsed.data;

  const clerkUser = await currentUser();
  if (!clerkUser) redirect("/sign-in");

  const email =
    clerkUser.primaryEmailAddress?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress;
  if (!email) {
    return { error: "Your account has no email address. Add one and try again." };
  }

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser.username ||
    email.split("@")[0];

  let created = false;
  try {
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          clerkUserId: userId,
          name,
          email,
          role,
          profileImage: clerkUser.imageUrl ?? null,
        },
      });
      if (role === "STUDENT") {
        await tx.userGamification.create({ data: { userId: user.id } });
      }
    });
    created = true;
  } catch {
    // Possible double-submit race or email collision. Re-check before failing.
    const raced = await db.user.findUnique({ where: { clerkUserId: userId } });
    if (raced) redirect(ROLE_HOME[raced.role]);
  }

  if (!created) {
    return {
      error: "We couldn't create your profile. An account with this email may already exist.",
    };
  }

  revalidatePath("/", "layout");
  redirect(ROLE_HOME[role]);
}
