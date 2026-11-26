import { Loader2, Wifi, WifiOff, AlertTriangle, CircleDashed } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RealtimeConnectionState } from "@/lib/realtime/types";

export type ConnectionBadgeState =
  | "connected"
  | "connecting"
  | "reconnecting"
  | "disconnected"
  | "error"
  | "idle";

export function ablyStateToBadge(state: RealtimeConnectionState): ConnectionBadgeState {
  switch (state) {
    case "connected":
      return "connected";
    case "initialized":
    case "connecting":
      return "connecting";
    case "disconnected":
    case "suspended":
      return "reconnecting";
    case "failed":
      return "error";
    default:
      return "disconnected";
  }
}

const CONFIG: Record<ConnectionBadgeState, { text: string; className: string }> = {
  connected: { text: "Connected", className: "border-emerald-400/40 bg-emerald-500/10 text-emerald-300" },
  connecting: { text: "Connecting…", className: "border-sky-400/40 bg-sky-500/10 text-sky-300" },
  reconnecting: { text: "Reconnecting…", className: "border-amber-400/40 bg-amber-500/10 text-amber-300" },
  disconnected: { text: "Disconnected", className: "border-red-400/40 bg-red-500/10 text-red-300" },
  error: { text: "Connection error", className: "border-red-400/40 bg-red-500/10 text-red-300" },
  idle: { text: "Not started", className: "border-white/15 bg-white/5 text-zinc-300" },
};

export function ConnectionBadge({
  state,
  label,
  className,
}: {
  state: ConnectionBadgeState;
  /** Optional prefix, e.g. "Realtime" or "Speech" */
  label?: string;
  className?: string;
}) {
  const { text, className: tone } = CONFIG[state];
  const Icon =
    state === "connected"
      ? Wifi
      : state === "connecting" || state === "reconnecting"
        ? Loader2
        : state === "idle"
          ? CircleDashed
          : state === "error"
            ? AlertTriangle
            : WifiOff;

  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        tone,
        className,
      )}
    >
      <Icon
        className={cn("size-3.5", (state === "connecting" || state === "reconnecting") && "animate-spin")}
        aria-hidden="true"
      />
      {label ? `${label}: ` : ""}
      {text}
    </span>
  );
}
