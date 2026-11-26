import { Trophy } from "lucide-react";
import { XPProgressBar } from "./xp-progress-bar";

export function LevelCard({
  totalXP,
  level,
  nextLevel,
  progressPct,
}: {
  totalXP: number;
  level: { index: number; name: string };
  nextLevel: { name: string; xpRequired: number } | null;
  progressPct: number;
}) {
  return (
    <section aria-label="Your level" className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-500/20">
          <Trophy className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Level {level.index}</p>
          <p className="truncate text-xl font-semibold text-foreground">{level.name}</p>
          <p className="text-sm tabular-nums text-muted-foreground">{totalXP} XP total</p>
        </div>
      </div>
      <div className="mt-5">
        <XPProgressBar progressPct={progressPct} totalXP={totalXP} nextLevel={nextLevel} />
      </div>
    </section>
  );
}
