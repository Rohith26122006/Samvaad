"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { escapeRegExp } from "./format";
import { TranscriptSegmentRow } from "./transcript-segment-row";

export type ViewerSegment = {
  id: string;
  text: string;
  offsetMs: number;
  source: "SPEECH" | "SIGN";
  author?: string;
};

export function TranscriptViewer({ segments }: { segments: ViewerSegment[] }) {
  const [query, setQuery] = useState("");
  const [onlyMatches, setOnlyMatches] = useState(false);
  const q = query.trim();

  const { matchCount, matchedLines } = useMemo(() => {
    if (!q) return { matchCount: 0, matchedLines: 0 };
    const re = new RegExp(escapeRegExp(q), "gi");
    let count = 0;
    let lines = 0;
    for (const s of segments) {
      const n = s.text.match(re)?.length ?? 0;
      if (n > 0) lines += 1;
      count += n;
    }
    return { matchCount: count, matchedLines: lines };
  }, [q, segments]);

  const visible = useMemo(() => {
    if (!q || !onlyMatches) return segments;
    const lower = q.toLowerCase();
    return segments.filter((s) => s.text.toLowerCase().includes(lower));
  }, [q, onlyMatches, segments]);

  return (
    <section aria-label="Lecture transcript" className="rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search this transcript"
            aria-label="Search transcript"
            className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={onlyMatches}
            onChange={(e) => setOnlyMatches(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          Only matching lines
        </label>
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {q
            ? `${matchCount} ${matchCount === 1 ? "match" : "matches"} in ${matchedLines} ${matchedLines === 1 ? "line" : "lines"}`
            : `${segments.length} ${segments.length === 1 ? "line" : "lines"}`}
        </p>
      </div>

      {visible.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted-foreground">No lines match “{q}”.</p>
      ) : (
        <ol className="max-h-[65vh] space-y-0.5 overflow-y-auto p-2">
          {visible.map((s) => (
            <TranscriptSegmentRow
              key={s.id}
              offsetMs={s.offsetMs}
              text={s.text}
              query={q}
              source={s.source}
              author={s.author}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
