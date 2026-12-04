"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Radio, Users } from "lucide-react";
import { endLecture, startLecture } from "@/lib/services/lectures";
import { useDeepgramTranscription } from "@/hooks/use-deepgram-transcription";
import { useTeacherChannel } from "@/hooks/use-teacher-channel";
import type { LectureLiveState } from "@/lib/realtime/types";
import { CaptionDisplay } from "@/components/live/caption-display";
import type { DisplayCaption } from "@/components/live/caption-line";
import { ConnectionBadge, ablyStateToBadge, type ConnectionBadgeState } from "@/components/live/connection-badge";
import { LiveAlert } from "@/components/live/live-alert";
import { LiveControls } from "@/components/live/live-controls";
import { MicStatus } from "@/components/live/mic-status";
import { ClassChatPanel } from "@/components/live/class-chat-panel";

interface TeacherLiveRoomProps {
  lecture: {
    id: string;
    title: string;
    description: string | null;
    status: "SCHEDULED" | "LIVE";
    actualStart: string | null;
  };
  classroomName: string;
  /** Segments already saved (e.g. after a page reload mid-lecture) */
  initialCaptions: DisplayCaption[];
}

function speechBadge(status: ReturnType<typeof useDeepgramTranscription>["status"]): {
  state: ConnectionBadgeState;
  label: string;
} {
  switch (status) {
    case "live":
      return { state: "connected", label: "Speech" };
    case "paused":
      return { state: "idle", label: "Speech paused" };
    case "connecting":
      return { state: "connecting", label: "Speech" };
    case "reconnecting":
      return { state: "reconnecting", label: "Speech" };
    case "error":
      return { state: "error", label: "Speech" };
    default:
      return { state: "idle", label: "Speech" };
  }
}

export function TeacherLiveRoom({ lecture, classroomName, initialCaptions }: TeacherLiveRoomProps) {
  const router = useRouter();
  const [lectureStatus, setLectureStatus] = useState<"SCHEDULED" | "LIVE">(lecture.status);
  const [busy, setBusy] = useState<"start" | "end" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const channel = useTeacherChannel(lecture.id);
  const { publishCaption, publishStatus, connectionState, studentCount, chatMessages } = channel;

  const dg = useDeepgramTranscription({
    lectureId: lecture.id,
    lectureStartedAt: lecture.actualStart,
    publishCaption,
  });

  const captions = useMemo<DisplayCaption[]>(() => {
    const map = new Map<string, DisplayCaption>();
    for (const c of initialCaptions) map.set(c.id, c);
    for (const s of dg.segments) {
      map.set(s.id, { id: s.id, text: s.text, source: s.source, offsetMs: s.offsetMs });
    }
    return [...map.values()].sort((a, b) => a.offsetMs - b.offsetMs);
  }, [initialCaptions, dg.segments]);

  // Tell students the state; republish when the viewer count changes so late joiners are in sync.
  const liveState: LectureLiveState | null =
    dg.status === "paused"
      ? "paused"
      : dg.status === "live" || dg.status === "connecting" || dg.status === "reconnecting"
        ? "live"
        : null;

  useEffect(() => {
    if (!liveState || connectionState !== "connected") return;
    publishStatus({ state: liveState }).catch(() => {
      /* students fall back to the lecture status from the server */
    });
  }, [liveState, studentCount, connectionState, publishStatus]);

  // Warn before closing the tab while captioning.
  const captioning = dg.status !== "idle" && dg.status !== "error";
  useEffect(() => {
    if (!captioning) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [captioning]);

  async function handleStart() {
    setActionError(null);
    setBusy("start");
    const t0 = Date.now();
    try {
      if (lectureStatus === "SCHEDULED") {
        const res = await startLecture(lecture.id);
        if (!res.ok) {
          setActionError(res.error);
          return;
        }
        setLectureStatus("LIVE");
      }
      await dg.start({ startedAtMs: t0 });
    } catch (e) {
      setActionError(e instanceof Error && e.message ? e.message : "Could not start the lecture.");
    } finally {
      setBusy(null);
    }
  }

  async function handleEnd() {
    setActionError(null);
    setBusy("end");
    try {
      await dg.stop(); // flush last words + persist while the lecture is still LIVE
      const res = await endLecture(lecture.id); // Part 2: COMPLETED + finalizeLecture
      if (!res.ok) {
        setActionError(res.error);
        setBusy(null);
        return;
      }
      await publishStatus({ state: "ended" }).catch(() => undefined);
      router.push(`/teacher/history/${lecture.id}`);
    } catch (e) {
      setActionError(e instanceof Error && e.message ? e.message : "Could not end the lecture.");
      setBusy(null);
    }
  }

  const speech = speechBadge(dg.status);

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-zinc-50 sm:text-2xl">{lecture.title}</h1>
            {lectureStatus === "LIVE" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-red-300">
                <Radio className="size-3.5 animate-pulse" aria-hidden="true" /> Live
              </span>
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-300">
                Scheduled
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-zinc-400">{classroomName}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ConnectionBadge state={ablyStateToBadge(connectionState)} label="Realtime" />
          <ConnectionBadge state={speech.state} label={speech.label} />
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-zinc-200"
            aria-live="polite"
          >
            <Users className="size-3.5" aria-hidden="true" />
            {studentCount} {studentCount === 1 ? "student" : "students"} connected
          </span>
        </div>
      </section>

      {dg.error && <LiveAlert>{dg.error.message}</LiveAlert>}
      {actionError && <LiveAlert>{actionError}</LiveAlert>}
      {channel.error && connectionState !== "connected" && <LiveAlert tone="warning">{channel.error}</LiveAlert>}
      {dg.publishError && <LiveAlert tone="warning">{dg.publishError}</LiveAlert>}
      {dg.persistError && <LiveAlert tone="warning">{dg.persistError}</LiveAlert>}
      {dg.status === "reconnecting" && (
        <LiveAlert tone="info">Captioning connection dropped. Reconnecting automatically; speech is not saved during the gap.</LiveAlert>
      )}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
        <LiveControls
          lectureStatus={lectureStatus}
          status={dg.status}
          busy={busy}
          onStart={handleStart}
          onPause={dg.pause}
          onResume={dg.resume}
          onEnd={handleEnd}
        />
        <MicStatus micActive={dg.micActive} status={dg.status} error={dg.error?.message} />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <CaptionDisplay
          className="h-[55vh] lg:col-span-2"
          captions={captions}
          interimText={dg.interimText}
          fontSize={28}
          lineSpacing={1.6}
          showTimestamps
          label="Live transcript"
          emptyTitle="Transcript will appear here"
          emptyHint="Start captioning and speak. Final text is shown in white, in-progress text in italics."
        />
        <aside className="space-y-4">
          {lectureStatus === "LIVE" ? (
            <ClassChatPanel lectureId={lecture.id} messages={chatMessages} />
          ) : (
            <p className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] p-4 text-xs text-zinc-400">
              Start the lecture to open temporary class chat (typing and ASL sign-to-text) alongside speech captions.
            </p>
          )}
          <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-zinc-400">
            Audio is streamed to the speech service for transcription only and is never stored. Only the teacher&apos;s
            speech text is saved to the lecture transcript.
          </p>
        </aside>
      </div>
    </div>
  );
}
