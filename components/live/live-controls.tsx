"use client";

import { useState } from "react";
import { Loader2, Mic, Pause, Play, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TranscriptionStatus } from "@/hooks/use-deepgram-transcription";

interface LiveControlsProps {
  lectureStatus: "SCHEDULED" | "LIVE";
  status: TranscriptionStatus;
  busy: "start" | "end" | null;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onEnd: () => void;
}

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50";
const primary = cn(base, "bg-emerald-500 text-emerald-950 hover:bg-emerald-400");
const neutral = cn(base, "border border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10");
const danger = cn(base, "bg-red-500 text-white hover:bg-red-400");

export function LiveControls({
  lectureStatus,
  status,
  busy,
  onStart,
  onPause,
  onResume,
  onEnd,
}: LiveControlsProps) {
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const canStart = status === "idle" || status === "error";
  const connecting = status === "connecting" || status === "reconnecting";

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Lecture controls">
      {canStart && (
        <button type="button" onClick={onStart} disabled={busy !== null} className={primary}>
          {busy === "start" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
          {lectureStatus === "SCHEDULED" ? "Start lecture" : status === "error" ? "Retry captioning" : "Start captioning"}
        </button>
      )}

      {connecting && (
        <button type="button" disabled className={neutral}>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {status === "connecting" ? "Connecting…" : "Reconnecting…"}
        </button>
      )}

      {status === "live" && (
        <button type="button" onClick={onPause} className={neutral}>
          <Pause className="size-4" aria-hidden="true" /> Pause
        </button>
      )}

      {status === "paused" && (
        <button type="button" onClick={onResume} className={primary}>
          <Play className="size-4" aria-hidden="true" /> Resume
        </button>
      )}

      {lectureStatus === "LIVE" &&
        (confirmingEnd ? (
          <div className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-1.5">
            <span className="text-sm text-red-200">End this lecture for everyone?</span>
            <button
              type="button"
              onClick={() => {
                setConfirmingEnd(false);
                onEnd();
              }}
              disabled={busy !== null}
              className={danger}
            >
              Yes, end
            </button>
            <button type="button" onClick={() => setConfirmingEnd(false)} className={neutral}>
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingEnd(true)}
            disabled={busy !== null}
            className={cn(neutral, "border-red-400/40 text-red-300 hover:bg-red-500/10")}
          >
            {busy === "end" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Square className="size-4" aria-hidden="true" />}
            End lecture
          </button>
        ))}
    </div>
  );
}
