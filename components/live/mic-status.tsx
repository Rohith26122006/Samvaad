import { AlertTriangle, Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TranscriptionStatus } from "@/hooks/use-deepgram-transcription";

interface MicStatusProps {
  micActive: boolean;
  status: TranscriptionStatus;
  error?: string | null;
}

/** Makes it unmistakable whether the microphone is currently capturing. */
export function MicStatus({ micActive, status, error }: MicStatusProps) {
  let text = "Microphone off";
  let tone = "border-white/15 bg-white/5 text-zinc-300";
  let Icon = MicOff;

  if (status === "error") {
    text = error ? "Microphone problem" : "Captioning stopped";
    tone = "border-red-400/40 bg-red-500/10 text-red-300";
    Icon = AlertTriangle;
  } else if (micActive) {
    text = status === "connecting" || status === "reconnecting" ? "Microphone ON · connecting…" : "Microphone ON · listening";
    tone = "border-red-400/50 bg-red-500/15 text-red-200";
    Icon = Mic;
  } else if (status === "paused") {
    text = "Microphone muted · paused";
    tone = "border-amber-400/40 bg-amber-500/10 text-amber-300";
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold", tone)}
    >
      <span className="relative flex size-3">
        {micActive && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75" aria-hidden="true" />
        )}
        <span
          className={cn(
            "relative inline-flex size-3 rounded-full",
            micActive ? "bg-red-500" : status === "error" ? "bg-red-400" : "bg-zinc-500",
          )}
          aria-hidden="true"
        />
      </span>
      <Icon className="size-4" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
