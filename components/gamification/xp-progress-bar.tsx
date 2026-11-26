export function XPProgressBar({
  progressPct,
  totalXP,
  nextLevel,
}: {
  progressPct: number;
  totalXP: number;
  nextLevel: { name: string; xpRequired: number } | null;
}) {
  const label = nextLevel
    ? `${totalXP} of ${nextLevel.xpRequired} XP toward ${nextLevel.name}`
    : `${totalXP} XP, maximum level reached`;
  return (
    <div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label={label}
        className="h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-700"
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
