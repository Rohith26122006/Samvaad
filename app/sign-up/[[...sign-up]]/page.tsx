import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { SignUp } from "@clerk/nextjs";
import { safeRedirectPath } from "@/lib/auth-redirect";
import { AuthShell } from "@/components/shared/auth-shell";
import { ClerkAuthCard } from "@/components/shared/clerk-auth-card";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_url?: string }>;
}) {
  const [{ userId }, sp, h] = await Promise.all([auth(), searchParams, headers()]);
  const target = safeRedirectPath(sp.redirect_url, h.get("host"));
  if (userId) redirect(target);

  return (
    <AuthShell>
      <Suspense>
        <ClerkAuthCard>
          <SignUp />
        </ClerkAuthCard>
      </Suspense>
    </AuthShell>
  );
}
