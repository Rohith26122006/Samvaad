"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Check, GraduationCap, Loader2, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { completeOnboarding } from "./actions";

const OPTIONS = [
  {
    role: "STUDENT",
    title: "I'm a student",
    icon: GraduationCap,
    points: ["Follow lectures with live captions", "Review transcripts anytime", "Earn XP, streaks and badges"],
  },
  {
    role: "TEACHER",
    title: "I'm a teacher",
    icon: Presentation,
    points: ["Create classrooms and schedule lectures", "Go live with speech-to-text", "Track attendance automatically"],
  },
] as const;

type RoleValue = (typeof OPTIONS)[number]["role"];

export function RoleSelector() {
  const [role, setRole] = useState<RoleValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!role) {
      setError("Please choose a role to continue.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await completeOnboarding({ role });
      // On success the action redirects; we only get here on failure.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="w-full">
      <fieldset disabled={pending} className="min-w-0">
        <legend className="sr-only">Choose your role</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {OPTIONS.map((opt, i) => {
            const selected = role === opt.role;
            return (
              <motion.label
                key={opt.role}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 * i, duration: 0.4 }}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  "relative flex cursor-pointer flex-col gap-4 rounded-2xl border bg-card p-6 text-left transition-colors",
                  "hover:border-primary/50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
                  selected && "border-primary bg-primary/5 shadow-lg shadow-primary/10",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={opt.role}
                  checked={selected}
                  onChange={() => {
                    setRole(opt.role);
                    setError(null);
                  }}
                  className="sr-only"
                />
                <span
                  aria-hidden
                  className={cn(
                    "absolute right-4 top-4 flex size-6 items-center justify-center rounded-full border transition-colors",
                    selected ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                >
                  {selected && <Check className="size-3.5" />}
                </span>
                <span className="inline-flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <opt.icon className="size-6" aria-hidden />
                </span>
                <span className="font-display text-xl font-semibold">{opt.title}</span>
                <ul className="space-y-1.5 text-sm text-muted-foreground">
                  {opt.points.map((p) => (
                    <li key={p} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </motion.label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-col items-center gap-3">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending || !role} className="min-w-48">
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden /> Setting up…
            </>
          ) : (
            "Continue"
          )}
        </Button>
        <p className="text-xs text-muted-foreground">Your role can&apos;t be changed later.</p>
      </div>
    </form>
  );
}
