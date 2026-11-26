import { Flame } from "lucide-react";

export function StreakCard({
  currentStreak,
  longestStreak,
  totalLecturesAttended,
}: {
  currentStreak: number;
  longestStreak: number;
  totalLecturesAttended: number;
}) {
  return (
    <section aria-label="Attendance streak" className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            currentStreak > 0 ? "bg-orange-500/15 text-orange-400" : "bg-muted text-muted-foreground"
          }`}
        >
          <Flame className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-xl font-semibold tabular-nums text-foreground">
            {currentStreak} <span className="text-sm font-normal text-muted-foreground">lecture streak</span>
          </p>
          <p className="text-xs text-muted-foreground">Attend consecutive lectures to keep it alive.</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0 rounded-lg bg-muted/50 p-3">
          <dt className="truncate text-xs text-muted-foreground">Longest streak</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{longestStreak}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-muted/50 p-3">
          <dt className="truncate text-xs text-muted-foreground">Lectures attended</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{totalLecturesAttended}</dd>
        </div>
      </dl>
    </section>
  );
}
