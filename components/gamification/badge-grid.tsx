import { Award, BookOpen, CalendarCheck, Flame, GraduationCap, Lock, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  GraduationCap,
  Flame,
  BookOpen,
  CalendarCheck,
  Award,
};

export type BadgeGridItem = {
  key: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
  earnedAt: Date | null;
};

export function BadgeGrid({ badges }: { badges: BadgeGridItem[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Badges">
      {badges.map((b) => {
        const Icon = ICONS[b.icon] ?? Award;
        const earned = b.earnedAt
          ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(b.earnedAt)
          : null;
        return (
          <li
            key={b.key}
            aria-label={
              b.unlocked
                ? `${b.name}, unlocked${earned ? ` on ${earned}` : ""}. ${b.description}`
                : `${b.name}, locked. ${b.description}`
            }
            className={`relative rounded-xl border p-4 text-center ${
              b.unlocked
                ? "border-amber-400/40 bg-gradient-to-b from-amber-400/10 to-transparent"
                : "border-border bg-card opacity-60"
            }`}
          >
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                b.unlocked ? "bg-amber-400/20 text-amber-300" : "bg-muted text-muted-foreground"
              }`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            {!b.unlocked ? <Lock className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" /> : null}
            <p className="mt-3 text-sm font-semibold text-foreground">{b.name}</p>
            <p className="mt-1 text-xs text-muted-foreground">{b.description}</p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">
              {b.unlocked ? `Earned ${earned ?? ""}` : "Locked"}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
