"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Ban, CheckCircle2, Hourglass, Pause, Radio, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAttendanceHeartbeat } from "@/hooks/use-attendance-heartbeat";
import { useCaptionPreferences } from "@/hooks/use-caption-preferences";
import { useCaptionStream } from "@/hooks/use-caption-stream";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { CaptionDisplay } from "@/components/live/caption-display";
import type { DisplayCaption } from "@/components/live/caption-line";
import { CaptionSettings } from "@/components/live/caption-settings";
import { ConnectionBadge, ablyStateToBadge } from "@/components/live/connection-badge";
import { LiveAlert } from "@/components/live/live-alert";
import { ClassChatPanel } from "@/components/live/class-chat-panel";

type ServerStatus = "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
type ViewState = "waiting" | "live" | "paused" | "ended" | "cancelled";

interface StudentLiveRoomProps {
  lecture: { id: string; title: string; status: ServerStatus };
  classroomName: string;
  teacherName: string;
  initialCaptions?: DisplayCaption[];
}

export function StudentLiveRoom({
  lecture,
  classroomName,
  teacherName,
  initialCaptions = [],
}: StudentLiveRoomProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const prefs = useCaptionPreferences();
  const { preferences } = prefs;

  const stream = useCaptionStream({
    lectureId: lecture.id,
    enabled: lecture.status !== "CANCELLED",
  });

  const view: ViewState = useMemo(() => {
    if (lecture.status === "CANCELLED") return "cancelled";
    if (lecture.status === "COMPLETED") return "ended";
    if (stream.liveState === "ended") return "ended";
    if (stream.liveState === "paused") return "paused";
    if (stream.liveState === "live") return "live";
    return lecture.status === "LIVE" ? "live" : "waiting";
  }, [lecture.status, stream.liveState]);

  const { attendanceError } = useAttendanceHeartbeat({
    lectureId: lecture.id,
    active: view === "live" || view === "paused",
    connected: stream.isConnected,
  });

  const captions = useMemo<DisplayCaption[]>(() => {
    if (initialCaptions.length === 0) return stream.captions;
    const map = new Map<string, DisplayCaption>();
    for (const c of initialCaptions) map.set(c.id, c);
    for (const c of stream.captions) map.set(c.id, c);
    return [...map.values()].sort((a, b) => a.offsetMs - b.offsetMs);
  }, [initialCaptions, stream.captions]);

  const hc = preferences.highContrast;

  return (
    <div className="space-y-4">
      {view === "waiting" && <AutoRefresh intervalMs={3000} />}

      <section
        className={cn(
          "flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4",
          hc ? "border-white bg-black" : "border-white/10 bg-zinc-900/60",
        )}
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-zinc-50 sm:text-xl">{lecture.title}</h1>
            {view === "live" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-red-300">
                <Radio className="size-3.5 animate-pulse" aria-hidden="true" /> Live
              </span>
            )}
            {view === "paused" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-amber-300">
                <Pause className="size-3.5" aria-hidden="true" /> Paused
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            {classroomName} · Teacher: {teacherName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionBadge state={ablyStateToBadge(stream.connectionState)} label="Captions" />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-zinc-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Settings2 className="size-4" aria-hidden="true" /> Caption settings
          </button>
        </div>
      </section>

      {stream.error && !stream.isConnected && <LiveAlert tone="warning">{stream.error}</LiveAlert>}
      {attendanceError && view !== "ended" && (
        <LiveAlert tone="warning">Attendance could not be recorded right now: {attendanceError}</LiveAlert>
      )}

      {view === "waiting" && (
        <div className="flex items-center gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-5 text-sky-100">
          <Hourglass className="size-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Waiting for the teacher to start</p>
            <p className="text-sm text-sky-200/80">This page updates automatically when the lecture begins.</p>
          </div>
        </div>
      )}

      {view === "paused" && (
        <LiveAlert tone="warning">The teacher paused captioning. It will resume shortly.</LiveAlert>
      )}

      {view === "cancelled" && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-400/30 bg-red-500/10 p-5 text-red-100">
          <Ban className="size-6 shrink-0" aria-hidden="true" />
          <p className="font-semibold">This lecture was cancelled.</p>
        </div>
      )}

      {view === "ended" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 text-emerald-100">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">This lecture has ended</p>
              <p className="text-sm text-emerald-200/80">The full transcript is available in your history.</p>
            </div>
          </div>
          <Link
            href={`/student/history/${lecture.id}`}
            className="rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            View transcript
          </Link>
        </div>
      )}

      {view !== "cancelled" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
          <CaptionDisplay
            className="h-[62vh]"
            captions={captions}
            fontSize={preferences.fontSize}
            lineSpacing={preferences.lineSpacing}
            highContrast={hc}
            emptyTitle={view === "waiting" ? "Waiting for the lecture to start" : "Listening for the teacher…"}
            emptyHint={
              view === "ended"
                ? "No captions were shown during your session."
                : "Captions will appear here, large and easy to read, as the teacher speaks."
            }
          />
          {(view === "live" || view === "paused") && (
            <ClassChatPanel lectureId={lecture.id} messages={stream.chatMessages} />
          )}
        </div>
      )}

      <CaptionSettings
        open={settingsOpen}
        onClose={closeSettings}
        fontSize={preferences.fontSize}
        lineSpacing={preferences.lineSpacing}
        highContrast={preferences.highContrast}
        onFontSizeChange={prefs.setFontSize}
        onLineSpacingChange={prefs.setLineSpacing}
        onHighContrastChange={prefs.setHighContrast}
        onReset={prefs.reset}
      />
    </div>
  );
}
