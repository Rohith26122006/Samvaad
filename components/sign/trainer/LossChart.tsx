import type { EpochStat } from "@/lib/sign/training";

type SeriesDef = { key: keyof EpochStat; label: string; color: string; dashed?: boolean };

const LOSS: SeriesDef[] = [
  { key: "loss", label: "train loss", color: "#f87171" },
  { key: "valLoss", label: "val loss", color: "#fbbf24", dashed: true },
];
const ACC: SeriesDef[] = [
  { key: "acc", label: "train acc", color: "#bef264" },
  { key: "valAcc", label: "val acc", color: "#c4b5fd", dashed: true },
];

function Chart({ history, series, title, maxY }: { history: EpochStat[]; series: SeriesDef[]; title: string; maxY?: number }) {
  const W = 320;
  const H = 140;
  const pad = 24;
  const ymax = maxY ?? Math.max(0.01, ...history.flatMap((h) => series.map((s) => h[s.key] as number)));
  const x = (i: number) => pad + (history.length <= 1 ? 0 : (i / (history.length - 1)) * (W - pad * 2));
  const y = (v: number) => H - pad - (Math.min(v, ymax) / ymax) * (H - pad * 2);
  const last = history[history.length - 1];
  return (
    <figure className="rounded-lg border bg-card/50 p-3">
      <figcaption className="mb-1 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{title}</span>
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1">
            <span className="inline-block h-0.5 w-4" style={{ background: s.color }} aria-hidden />
            {s.label}
            {last ? ` ${(last[s.key] as number).toFixed(3)}` : ""}
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} per epoch`} className="w-full">
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="currentColor" opacity={0.25} />
        <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="currentColor" opacity={0.25} />
        <text x={4} y={pad + 4} fontSize={9} fill="currentColor" opacity={0.6}>
          {ymax.toFixed(1)}
        </text>
        <text x={4} y={H - pad} fontSize={9} fill="currentColor" opacity={0.6}>
          0
        </text>
        {series.map((s) => (
          <polyline
            key={s.key}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeDasharray={s.dashed ? "4 3" : undefined}
            points={history.map((h, i) => `${x(i)},${y(h[s.key] as number)}`).join(" ")}
          />
        ))}
      </svg>
    </figure>
  );
}

export function LossChart({ history }: { history: EpochStat[] }) {
  if (history.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Chart history={history} series={LOSS} title="Loss" />
      <Chart history={history} series={ACC} title="Accuracy" maxY={1} />
    </div>
  );
}
