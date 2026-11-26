"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HEARTBEAT_MS = 10_000;

/**
 * Student attendance signal. Sends `join` when the lecture becomes active, then a
 * `heartbeat` every 10s while the tab is visible AND Ably is connected, plus a final
 * keepalive beat when hiding/leaving the page so earned seconds are not lost.
 */
export function useAttendanceHeartbeat(params: {
  lectureId: string;
  active: boolean;
  connected: boolean;
}) {
  const { lectureId, active, connected } = params;
  const [error, setError] = useState<string | null>(null);
  const joinedRef = useRef(false);
  const connectedRef = useRef(connected);

  useEffect(() => {
    connectedRef.current = connected;
  }, [connected]);

  const send = useCallback(
    async (event: "join" | "heartbeat", keepalive = false) => {
      try {
        const res = await fetch(`/api/lectures/${lectureId}/presence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event }),
          keepalive,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
          throw new Error(body?.error?.message ?? `Attendance sync failed (${res.status})`);
        }
        if (event === "join") joinedRef.current = true;
        setError(null);
      } catch (e) {
        if (!keepalive) {
          setError(e instanceof Error ? e.message : "Attendance sync failed");
        }
      }
    },
    [lectureId],
  );

  useEffect(() => {
    if (!active) return;

    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (!connectedRef.current) return;
      void send(joinedRef.current ? "heartbeat" : "join");
    };

    if (!joinedRef.current) void send("join"); // join on mount / when lecture becomes active
    const interval = setInterval(tick, HEARTBEAT_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tick();
      } else if (joinedRef.current && connectedRef.current) {
        void send("heartbeat", true);
      }
    };
    const onPageHide = () => {
      if (joinedRef.current && connectedRef.current) {
        void send("heartbeat", true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [active, send]);

  // If Ably connects after initial mount, sync join/heartbeat immediately instead of waiting a full interval.
  useEffect(() => {
    if (active && connected && document.visibilityState === "visible") {
      void send(joinedRef.current ? "heartbeat" : "join");
    }
  }, [active, connected, send]);

  return { attendanceError: error };
}
