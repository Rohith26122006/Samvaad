import { SignCaptionMeta } from "@/components/sign/SignCaptionMeta";
import { escapeRegExp, formatOffset } from "./format";

export function TranscriptSegmentRow({
  offsetMs,
  text,
  query,
  source = "SPEECH",
  author,
}: {
  offsetMs: number;
  text: string;
  query: string;
  source?: "SPEECH" | "SIGN";
  author?: string;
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
        {source === "SIGN" ? <SignCaptionMeta author={author} className="mr-2" /> : null}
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
