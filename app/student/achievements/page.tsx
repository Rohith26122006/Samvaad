import { Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getGamificationSummary, getXPHistory } from "@/lib/services/gamification";
import { BadgeGrid } from "@/components/gamification/badge-grid";
import { LevelCard } from "@/components/gamification/level-card";
import { StreakCard } from "@/components/gamification/streak-card";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";
import { formatDateTime } from "@/components/transcript/format";

export const dynamic = "force-dynamic";

export default async function StudentAchievementsPage() {
  const user = await requireRole("STUDENT");
  const [summary, history] = await Promise.all([getGamificationSummary(user.id), getXPHistory(user.id, 30)]);

  return (
    <div className="space-y-8">
      <PageIntro
        title="Achievements"
        description="Earn XP by attending lectures (70% presence or more), build streaks and unlock badges."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <LevelCard
          totalXP={summary.totalXP}
          level={summary.level}
          nextLevel={summary.nextLevel}
          progressPct={summary.progressPct}
        />
        <StreakCard
          currentStreak={summary.currentStreak}
          longestStreak={summary.longestStreak}
          totalLecturesAttended={summary.totalLecturesAttended}
        />
      </div>

      <section aria-labelledby="badges-heading">
        <h2 id="badges-heading" className="mb-3 text-lg font-semibold text-foreground">
          Badges
        </h2>
        <BadgeGrid badges={summary.badges} />
      </section>

      <section aria-labelledby="xp-heading">
        <h2 id="xp-heading" className="mb-3 text-lg font-semibold text-foreground">
          XP history
        </h2>
        {history.length === 0 ? (
          <EmptyPanel
            icon={Sparkles}
            title="No XP yet"
            description="Attend a live lecture for at least 70% of its duration to earn your first 20 XP."
          />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {history.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{x.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {x.lectureTitle ? `${x.lectureTitle} · ` : ""}
                    {formatDateTime(x.createdAt)}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-emerald-400">+{x.amount} XP</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
