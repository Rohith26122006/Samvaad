import { escapeRegExp, formatOffset } from "./format";

export function TranscriptSegmentRow({
  offsetMs,
  text,
  query,
  source = "SPEECH",
}: {
  offsetMs: number;
  text: string;
  query: string;
  source?: "SPEECH" | "SIGN";
}) {
  const parts = query ? text.split(new RegExp(`(${escapeRegExp(query)})`, "gi")) : [text];

  return (
    <li className="flex gap-4 rounded-lg px-3 py-2 hover:bg-muted/40">
      <span
        className="w-14 shrink-0 pt-0.5 text-right font-mono text-sm tabular-nums text-muted-foreground"
        aria-label={`Timestamp ${formatOffset(offsetMs)}`}
      >
        {formatOffset(offsetMs)}
      </span>
      <p className="text-base leading-relaxed text-foreground">
        {source === "SIGN" ? (
          <span className="mr-2 rounded bg-sky-500/15 px-1.5 py-0.5 text-xs font-medium text-sky-300">SIGN</span>
        ) : null}
        {parts.map((part, i) =>
          i % 2 === 1 ? (
            <mark key={i} className="rounded bg-yellow-300 px-0.5 text-black">
              {part}
            </mark>
          ) : (
            <span key={i}>{part}</span>
          ),
        )}
      </p>
    </li>
  );
}
