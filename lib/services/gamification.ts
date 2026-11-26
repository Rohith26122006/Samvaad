import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ATTENDANCE_THRESHOLD } from "@/lib/constants";
import { MAX_HEARTBEAT_SECONDS } from "@/lib/services/attendance";
import {
  BADGE_DEFINITIONS,
  CONSISTENT_LEARNER_STREAK,
  DEDICATED_SCHOLAR_LECTURES,
  PERFECT_WEEK_MIN_LECTURES,
  XP_REWARDS,
  badgeReason,
  describeXPReason,
  getLevelForXP,
  getNextLevel,
  type BadgeKey,
} from "@/lib/gamification/config";

type Tx = Prisma.TransactionClient;

/* ------------------------------------------------------------------ */
/* Pure helpers                                                        */
/* ------------------------------------------------------------------ */

type EligibleLecture = { scheduledStart: Date; attended: boolean };

function computeStreaks(lectures: EligibleLecture[]): { current: number; longest: number } {
  let run = 0;
  let longest = 0;
  for (const l of lectures) {
    if (l.attended) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  return { current: run, longest };
}

/** Monday (UTC) of the calendar week containing d, as YYYY-MM-DD. */
function weekKey(d: Date): string {
  const dayFromMonday = (d.getUTCDay() + 6) % 7;
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dayFromMonday);
  return new Date(monday).toISOString().slice(0, 10);
}

function hasPerfectWeek(lectures: EligibleLecture[], pendingWeeks: Set<string>): boolean {
  const weeks = new Map<string, { total: number; attended: number }>();
  for (const l of lectures) {
    const k = weekKey(l.scheduledStart);
    const w = weeks.get(k) ?? { total: 0, attended: 0 };
    w.total += 1;
    if (l.attended) w.attended += 1;
    weeks.set(k, w);
  }
  for (const [k, w] of weeks) {
    if (pendingWeeks.has(k)) continue; // week still has upcoming/live lectures
    if (w.total >= PERFECT_WEEK_MIN_LECTURES && w.attended === w.total) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Per-student recomputation (always from scratch)                     */
/* ------------------------------------------------------------------ */

async function loadStreakInputs(tx: Tx, userId: string) {
  const memberships = await tx.classroomMember.findMany({
    where: { studentId: userId },
    select: { classroomId: true, joinedAt: true },
  });
  const joinedAt = new Map(memberships.map((m) => [m.classroomId, m.joinedAt]));
  const classroomIds = [...joinedAt.keys()];
  if (classroomIds.length === 0) {
    return { eligible: [] as EligibleLecture[], pendingWeeks: new Set<string>() };
  }

  const completed = await tx.lecture.findMany({
    where: { classroomId: { in: classroomIds }, status: "COMPLETED", finalizedAt: { not: null } },
    orderBy: [{ scheduledStart: "asc" }, { id: "asc" }],
    select: {
      classroomId: true,
      scheduledStart: true,
      attendances: { where: { studentId: userId }, select: { attended: true } },
    },
  });
  // Only lectures scheduled after the student joined that classroom; CANCELLED are excluded by status.
  const eligible: EligibleLecture[] = completed
    .filter((l) => l.scheduledStart >= (joinedAt.get(l.classroomId) as Date))
    .map((l) => ({ scheduledStart: l.scheduledStart, attended: l.attendances[0]?.attended ?? false }));

  const pending = await tx.lecture.findMany({
    where: { classroomId: { in: classroomIds }, status: { in: ["SCHEDULED", "LIVE"] } },
    select: { classroomId: true, scheduledStart: true },
  });
  const pendingWeeks = new Set(
    pending
      .filter((l) => l.scheduledStart >= (joinedAt.get(l.classroomId) as Date))
      .map((l) => weekKey(l.scheduledStart)),
  );

  return { eligible, pendingWeeks };
}

async function refreshStudentProgress(tx: Tx, userId: string, lectureId: string) {
  await tx.userGamification.upsert({ where: { userId }, create: { userId }, update: {} });
  const previous = await tx.userGamification.findUniqueOrThrow({ where: { userId } });

  const { eligible, pendingWeeks } = await loadStreakInputs(tx, userId);
  const streaks = computeStreaks(eligible);
  const totalAttended = await tx.attendance.count({
    where: { studentId: userId, attended: true, lecture: { status: "COMPLETED" } },
  });

  // Badges
  const earned: BadgeKey[] = [];
  if (totalAttended >= 1) earned.push("FIRST_LECTURE");
  if (streaks.longest >= CONSISTENT_LEARNER_STREAK) earned.push("CONSISTENT_LEARNER");
  if (totalAttended >= DEDICATED_SCHOLAR_LECTURES) earned.push("DEDICATED_SCHOLAR");
  if (hasPerfectWeek(eligible, pendingWeeks)) earned.push("PERFECT_WEEK");

  for (const key of earned) {
    const def = BADGE_DEFINITIONS.find((b) => b.key === key)!;
    // Upsert so the system still works even if the seed script has not run yet.
    const badge = await tx.badge.upsert({
      where: { key },
      create: {
        key,
        name: def.name,
        description: def.description,
        icon: def.icon,
        requirement: def.requirement,
      },
      update: {},
    });
    const created = await tx.userBadge.createMany({
      data: [{ userId, badgeId: badge.id }],
      skipDuplicates: true,
    });
    if (created.count > 0) {
      await tx.xPTransaction.createMany({
        data: [{ userId, amount: def.bonusXP, reason: badgeReason(key), lectureId }],
        skipDuplicates: true,
      });
    }
  }

  // XP is always the sum of the ledger, so it can never drift.
  const agg = await tx.xPTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  const totalXP = agg._sum.amount ?? 0;

  await tx.userGamification.update({
    where: { userId },
    data: {
      totalXP,
      currentLevel: getLevelForXP(totalXP).index,
      totalLecturesAttended: totalAttended,
      currentStreak: streaks.current,
      longestStreak: Math.max(previous.longestStreak, streaks.longest),
    },
  });
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Idempotent: the first caller atomically claims Lecture.finalizedAt inside the transaction;
 * every later call (or a concurrent one) is a no-op. If anything fails the whole transaction
 * (including the claim) rolls back, so it can be retried.
 */
export async function finalizeLecture(lectureId: string): Promise<void> {
  await db.$transaction(
    async (tx) => {
      const claimed = await tx.lecture.updateMany({
        where: { id: lectureId, status: "COMPLETED", finalizedAt: null },
        data: { finalizedAt: new Date() },
      });
      if (claimed.count === 0) return;

      const lecture = await tx.lecture.findUniqueOrThrow({
        where: { id: lectureId },
        select: { classroomId: true, scheduledStart: true, actualStart: true, actualEnd: true },
      });
      const start = lecture.actualStart ?? lecture.scheduledStart;
      const end = lecture.actualEnd ?? new Date();
      const durationSec = Math.max(0, (end.getTime() - start.getTime()) / 1000);

      const members = await tx.classroomMember.findMany({
        where: { classroomId: lecture.classroomId },
        select: { studentId: true },
      });
      const attendances = await tx.attendance.findMany({ where: { lectureId } });
      const byStudent = new Map(attendances.map((a) => [a.studentId, a]));

      for (const { studentId } of members) {
        const att = byStudent.get(studentId);
        if (att) {
          // Credit the final active window between last heartbeat and lecture end if the student
          // was still connected (lastSeenAt within one heartbeat cap), so short lectures don't
          // penalize students when the teacher ends before the next scheduled tick.
          const tailGapSec = (end.getTime() - att.lastSeenAt.getTime()) / 1000;
          const trailingSec =
            att.leftAt === null && tailGapSec > 0 && tailGapSec <= MAX_HEARTBEAT_SECONDS
              ? Math.round(tailGapSec)
              : 0;
          const totalSeconds = Math.min(Math.round(durationSec), att.secondsPresent + trailingSec);
          const pct = durationSec > 0 ? Math.min(1, totalSeconds / durationSec) : 0;
          const attended = pct >= ATTENDANCE_THRESHOLD;
          const leftAt = new Date(
            Math.min(end.getTime(), trailingSec > 0 ? end.getTime() : att.lastSeenAt.getTime()),
          );
          await tx.attendance.update({
            where: { id: att.id },
            data: { secondsPresent: totalSeconds, attendancePercentage: pct, attended, leftAt },
          });
          if (attended) {
            await tx.xPTransaction.createMany({
              data: [
                {
                  userId: studentId,
                  amount: XP_REWARDS.LECTURE_ATTENDED,
                  reason: "LECTURE_ATTENDED",
                  lectureId,
                },
              ],
              skipDuplicates: true,
            });
          }
        }
        await refreshStudentProgress(tx, studentId, lectureId);
      }
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

export type GamificationSummaryData = {
  totalXP: number;
  level: { index: number; name: string };
  nextLevel: { name: string; xpRequired: number } | null;
  progressPct: number;
  currentStreak: number;
  longestStreak: number;
  totalLecturesAttended: number;
  badges: {
    key: string;
    name: string;
    description: string;
    icon: string;
    unlocked: boolean;
    earnedAt: Date | null;
  }[];
};

export async function getGamificationSummary(userId: string): Promise<GamificationSummaryData> {
  const [gam, dbBadges, userBadges] = await Promise.all([
    db.userGamification.findUnique({ where: { userId } }),
    db.badge.findMany(),
    db.userBadge.findMany({ where: { userId }, select: { badgeId: true, earnedAt: true } }),
  ]);

  const totalXP = gam?.totalXP ?? 0;
  const level = getLevelForXP(totalXP);
  const next = getNextLevel(totalXP);
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((totalXP - level.xpRequired) / (next.xpRequired - level.xpRequired)) * 100)))
    : 100;

  const earnedAtByBadgeId = new Map(userBadges.map((b) => [b.badgeId, b.earnedAt]));
  const source = dbBadges.length
    ? dbBadges.map((b) => ({ id: b.id, key: b.key, name: b.name, description: b.description, icon: b.icon }))
    : BADGE_DEFINITIONS.map((d) => ({ id: "", key: d.key, name: d.name, description: d.description, icon: d.icon }));
  const order = (key: string) => {
    const i = BADGE_DEFINITIONS.findIndex((d) => d.key === key);
    return i === -1 ? 999 : i;
  };

  const badges = source
    .map((b) => {
      const earnedAt = earnedAtByBadgeId.get(b.id) ?? null;
      return {
        key: b.key,
        name: b.name,
        description: b.description,
        icon: b.icon,
        unlocked: earnedAt !== null,
        earnedAt,
      };
    })
    .sort((a, b) => order(a.key) - order(b.key));

  return {
    totalXP,
    level: { index: level.index, name: level.name },
    nextLevel: next ? { name: next.name, xpRequired: next.xpRequired } : null,
    progressPct,
    currentStreak: gam?.currentStreak ?? 0,
    longestStreak: gam?.longestStreak ?? 0,
    totalLecturesAttended: gam?.totalLecturesAttended ?? 0,
    badges,
  };
}

export type XPHistoryItem = {
  id: string;
  amount: number;
  label: string;
  lectureTitle: string | null;
  createdAt: Date;
};

export async function getXPHistory(userId: string, limit = 30): Promise<XPHistoryItem[]> {
  const rows = await db.xPTransaction.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      amount: true,
      reason: true,
      createdAt: true,
      lecture: { select: { title: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    amount: r.amount,
    label: describeXPReason(r.reason),
    lectureTitle: r.lecture?.title ?? null,
    createdAt: r.createdAt,
  }));
}
