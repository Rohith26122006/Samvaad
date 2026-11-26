/**
 * Pure configuration (no server-only imports) so it can be used by
 * the seed script, server services and UI components alike.
 */

export type LevelDef = { index: number; name: string; xpRequired: number };

export const LEVELS: readonly LevelDef[] = [
  { index: 1, name: "Beginner", xpRequired: 0 },
  { index: 2, name: "Explorer", xpRequired: 100 },
  { index: 3, name: "Scholar", xpRequired: 300 },
  { index: 4, name: "Expert", xpRequired: 600 },
  { index: 5, name: "Master", xpRequired: 1000 },
] as const;

export function getLevelForXP(xp: number): LevelDef {
  let current = LEVELS[0];
  for (const level of LEVELS) {
    if (xp >= level.xpRequired) current = level;
  }
  return current;
}

export function getNextLevel(xp: number): LevelDef | null {
  return LEVELS.find((l) => l.xpRequired > xp) ?? null;
}

export const XP_REWARDS = {
  LECTURE_ATTENDED: 20,
  BADGE_FIRST_LECTURE: 10,
  BADGE_CONSISTENT_LEARNER: 30,
  BADGE_DEDICATED_SCHOLAR: 100,
  BADGE_PERFECT_WEEK: 50,
} as const;

export const CONSISTENT_LEARNER_STREAK = 5;
export const DEDICATED_SCHOLAR_LECTURES = 20;
export const PERFECT_WEEK_MIN_LECTURES = 2;

export type BadgeKey =
  | "FIRST_LECTURE"
  | "CONSISTENT_LEARNER"
  | "DEDICATED_SCHOLAR"
  | "PERFECT_WEEK";

export type BadgeDefinition = {
  key: BadgeKey;
  name: string;
  description: string;
  icon: string; // lucide icon name
  requirement: string;
  bonusXP: number;
};

export function badgeReason(key: BadgeKey): string {
  return `BADGE_${key}`;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    key: "FIRST_LECTURE",
    name: "First Steps",
    description: "You attended your very first lecture.",
    icon: "GraduationCap",
    requirement: "Attend 1 lecture (70% or more presence).",
    bonusXP: XP_REWARDS.BADGE_FIRST_LECTURE,
  },
  {
    key: "CONSISTENT_LEARNER",
    name: "Consistent Learner",
    description: "Five lectures in a row, no misses.",
    icon: "Flame",
    requirement: `Attend ${CONSISTENT_LEARNER_STREAK} consecutive lectures.`,
    bonusXP: XP_REWARDS.BADGE_CONSISTENT_LEARNER,
  },
  {
    key: "DEDICATED_SCHOLAR",
    name: "Dedicated Scholar",
    description: "Twenty lectures attended. Real commitment.",
    icon: "BookOpen",
    requirement: `Attend ${DEDICATED_SCHOLAR_LECTURES} lectures in total.`,
    bonusXP: XP_REWARDS.BADGE_DEDICATED_SCHOLAR,
  },
  {
    key: "PERFECT_WEEK",
    name: "Perfect Week",
    description: "You attended every lecture in a calendar week.",
    icon: "CalendarCheck",
    requirement: `Attend every lecture in a calendar week (minimum ${PERFECT_WEEK_MIN_LECTURES} lectures that week).`,
    bonusXP: XP_REWARDS.BADGE_PERFECT_WEEK,
  },
] as const;

/** Human readable label for an XPTransaction.reason */
export function describeXPReason(reason: string): string {
  if (reason === "LECTURE_ATTENDED") return "Attended a lecture";
  if (reason.startsWith("BADGE_")) {
    const key = reason.slice("BADGE_".length);
    const def = BADGE_DEFINITIONS.find((b) => b.key === key);
    return def ? `Badge unlocked: ${def.name}` : "Badge bonus";
  }
  return reason;
}
