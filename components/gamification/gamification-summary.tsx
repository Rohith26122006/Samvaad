import { getGamificationSummary } from "@/lib/services/gamification";
import { BadgeGrid } from "./badge-grid";
import { LevelCard } from "./level-card";
import { StreakCard } from "./streak-card";

export default async function GamificationSummary({
  userId,
  showBadges = false,
}: {
  userId: string;
  showBadges?: boolean;
}) {
  const s = await getGamificationSummary(userId);
  return (
    <div className="@container space-y-4">
      <div className="grid gap-4 @[520px]:grid-cols-2">
        <LevelCard totalXP={s.totalXP} level={s.level} nextLevel={s.nextLevel} progressPct={s.progressPct} />
        <StreakCard
          currentStreak={s.currentStreak}
          longestStreak={s.longestStreak}
          totalLecturesAttended={s.totalLecturesAttended}
        />
      </div>
      {showBadges ? <BadgeGrid badges={s.badges} /> : null}
    </div>
  );
}
