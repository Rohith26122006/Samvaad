"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { CaptionLine, type DisplayCaption } from "@/components/live/caption-line";

interface CaptionDisplayProps {
  captions: DisplayCaption[];
  /** Interim text (teacher view only); rendered differently and aria-hidden */
  interimText?: string;
  fontSize?: number;
  lineSpacing?: number;
  highContrast?: boolean;
  showTimestamps?: boolean;
  emptyTitle?: string;
  emptyHint?: string;
  label?: string;
  className?: string;
}

/**
 * Scrollable caption log. Final captions live in a role="log" aria-live="polite" region.
 * Auto-scroll pauses when the reader scrolls up (scroll-lock) and can be toggled manually.
 */
export function CaptionDisplay({
  captions,
  interimText = "",
  fontSize = 32,
  lineSpacing = 1.6,
  highContrast = false,
  showTimestamps = false,
  emptyTitle = "No captions yet",
  emptyHint = "Captions will appear here as soon as the teacher starts speaking.",
  label = "Live captions",
  className,
}: CaptionDisplayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  const scrollToBottom = useCallback(() => {
    const el = containerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    if (autoScroll) scrollToBottom();
  }, [captions, interimText, autoScroll, fontSize, lineSpacing, scrollToBottom]);

  const onScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    setAutoScroll(nearBottom);
  };

  const isEmpty = captions.length === 0 && interimText.length === 0;

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col overflow-hidden rounded-2xl border",
        highContrast ? "border-white bg-black" : "border-white/10 bg-zinc-950",
        className,
      )}
    >
      <div
        ref={containerRef}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label={label}
        tabIndex={0}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:p-8"
        style={{ fontSize: `${fontSize}px`, lineHeight: lineSpacing }}
      >
        {isEmpty && (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
            <p className={cn("text-xl font-semibold", highContrast ? "text-white" : "text-zinc-200")}>{emptyTitle}</p>
            <p className={cn("mt-1 max-w-md text-base", highContrast ? "text-white/80" : "text-zinc-400")}>{emptyHint}</p>
          </div>
        )}

        {captions.map((caption) => (
          <CaptionLine
            key={caption.id}
            caption={caption}
            highContrast={highContrast}
            showTimestamp={showTimestamps}
          />
        ))}

        {interimText.length > 0 && (
          <CaptionLine
            caption={{ id: "interim", text: interimText, source: "SPEECH", offsetMs: 0 }}
            interim
            highContrast={highContrast}
          />
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          const next = !autoScroll;
          setAutoScroll(next);
          if (next) scrollToBottom();
        }}
        aria-pressed={autoScroll}
        className={cn(
          "absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400",
          highContrast
            ? "border-white bg-black text-white"
            : "border-white/15 bg-zinc-900/95 text-zinc-200 hover:bg-zinc-800",
        )}
      >
        {autoScroll ? (
          <>
            <Lock className="size-3.5" aria-hidden="true" /> Auto-scroll on
          </>
        ) : (
          <>
            <ArrowDownToLine className="size-3.5" aria-hidden="true" /> Jump to latest
          </>
        )}
      </button>
    </div>
  );
}
