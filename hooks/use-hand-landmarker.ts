"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { HandTrackingSession, type CameraStatus } from "@/lib/sign/landmarker";
import type { HandFrame } from "@/lib/sign/types";

export type CameraDevice = { deviceId: string; label: string };

/**
 * React wrapper around HandTrackingSession (camera + MediaPipe Hand Landmarker, 2 hands, VIDEO mode).
 * `onFrame` is called for every processed frame (and with null when the camera stops);
 * landmark data is NOT kept in React state to avoid re-rendering at video frame rate.
 * Attach `videoRef` to a <video> element that is always rendered.
 */
export function useHandLandmarker(onFrame?: (frame: HandFrame | null) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<HandTrackingSession | null>(null);
  const onFrameRef = useRef(onFrame);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  useEffect(() => {
    const session = new HandTrackingSession({
      onFrame: (f) => onFrameRef.current?.(f),
      onStatus: (s, e) => {
        setStatus(s);
        setError(e);
      },
      onFps: setFps,
      onDevices: setDevices,
    });
    sessionRef.current = session;
    return () => {
      session.dispose(); // stops every camera track
      sessionRef.current = null;
    };
  }, []);

  const start = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    s.setVideo(videoRef.current);
    await s.start(deviceId || undefined);
  }, [deviceId]);

  const stop = useCallback(() => {
    sessionRef.current?.stop();
  }, []);

  const switchDevice = useCallback(async (id: string) => {
    setDeviceId(id);
    const s = sessionRef.current;
    if (!s) return;
    if (s.status === "active") {
      s.stop();
      s.setVideo(videoRef.current);
      await s.start(id || undefined);
    }
  }, []);

  return { videoRef, status, error, fps, devices, deviceId, start, stop, switchDevice };
}
