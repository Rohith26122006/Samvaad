import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { SignTrainer } from "@/components/sign/trainer/SignTrainer";

export const metadata: Metadata = { title: "ASL sign trainer" };

export default async function SignTrainerPage() {
  await requireRole("TEACHER"); // redirects students to their dashboard, signed-out users to /sign-in

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b px-4 py-3 sm:px-6">
        <Logo href="/teacher/dashboard" />
        <Button asChild variant="ghost" size="sm">
          <Link href="/teacher/dashboard">
            <ArrowLeft aria-hidden /> Back to dashboard
          </Link>
        </Button>
      </header>
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">ASL sign trainer</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Record samples or import an ASL image dataset folder, train a classifier in your browser, test it live, then
            download the model files. Covers ASL fingerspelling and selected static signs.
          </p>
        </div>
        <SignTrainer />
      </main>
    </div>
  );
}
