"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CaptionPayload } from "@/lib/realtime/types";

/**
 * Teacher-side speech-to-text.
 *
 * SECURITY: only a ~60s temporary token (minted by POST /api/deepgram/token) is used here.
 * The permanent Deepgram key never exists in client code. NO AUDIO IS STORED anywhere:
 * audio chunks go straight from MediaRecorder to Deepgram's WebSocket.
 *
 * Audio format: MediaRecorder emits a containerized stream (webm/opus or mp4). Deepgram
 * auto-detects containers, so `encoding` / `sample_rate` must NOT be set for this input.
 */

export type TranscriptionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "paused"
  | "reconnecting"
  | "error";

export type TranscriptionErrorCode =
  | "UNSUPPORTED"
  | "MIC_DENIED"
  | "MIC_UNAVAILABLE"
  | "MIC_DISCONNECTED"
  | "TOKEN_FAILED"
  | "SOCKET_FAILED";

export interface TranscriptionError {
  code: TranscriptionErrorCode;
  message: string;
}

export interface FinalSegment {
  id: string;
  text: string;
  offsetMs: number;
  source: "SPEECH";
  confidence?: number;
}

export interface UseDeepgramTranscriptionOptions {
  lectureId: string;
  /** ISO of Lecture.actualStart (null if unknown) */
  lectureStartedAt: string | null;
  /** Publishes a final caption to the Ably channel */
  publishCaption: (caption: CaptionPayload) => Promise<void>;
  onFinalSegment?: (segment: FinalSegment) => void;
}

interface PendingSegment {
  clientSegmentId: string;
  text: string;
  offsetMs: number;
  source: "SPEECH";
  isFinal: true;
}

interface DeepgramMessage {
  type?: string;
  is_final?: boolean;
  duration?: number;
  channel?: { alternatives?: { transcript?: string; confidence?: number }[] };
}

const DEEPGRAM_URL = "wss://api.deepgram.com/v1/listen";
const DEEPGRAM_PARAMS = new URLSearchParams({
  model: "nova-3",
  language: "en",
  interim_results: "true",
  smart_format: "true",
  punctuate: "true",
  endpointing: "300",
});
const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];
const CHUNK_MS = 250;
const KEEPALIVE_MS = 4000;
const MAX_RECONNECT_ATTEMPTS = 8;
const MAX_SEGMENTS_IN_MEMORY = 1000;

class TokenFetchError extends Error {
  readonly retryable: boolean;
  constructor(message: string, retryable: boolean) {
    super(message);
    this.retryable = retryable;
  }
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function useDeepgramTranscription(options: UseDeepgramTranscriptionOptions) {
  const { lectureId, lectureStartedAt } = options;

  const [status, setStatusState] = useState<TranscriptionStatus>("idle");
  const [micActive, setMicActive] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [segments, setSegments] = useState<FinalSegment[]>([]);
  const [error, setError] = useState<TranscriptionError | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const publishRef = useRef(options.publishCaption);
  const onFinalRef = useRef(options.onFinalSegment);
  const lectureStartedAtRef = useRef<string | null>(lectureStartedAt);
  useEffect(() => {
    publishRef.current = options.publishCaption;
    onFinalRef.current = options.onFinalSegment;
    lectureStartedAtRef.current = lectureStartedAt;
  });

  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desiredRef = useRef<"running" | "stopped">("stopped");
  const pausedRef = useRef(false);
  const statusRef = useRef<TranscriptionStatus>("idle");
  const attemptRef = useRef(0);
  const fallbackBaseRef = useRef<number | null>(null);
  const pendingRef = useRef<PendingSegment[]>([]);
  const flushingRef = useRef(false);
  const persistAttemptRef = useRef(0);
  const connectRef = useRef<(isReconnect: boolean) => Promise<void>>(async () => {});

  const setStatus = useCallback((next: TranscriptionStatus) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  const getBaseMs = useCallback((): number => {
    const iso = lectureStartedAtRef.current;
    if (iso) {
      const t = Date.parse(iso);
      if (!Number.isNaN(t)) return t;
    }
    if (fallbackBaseRef.current === null) fallbackBaseRef.current = Date.now();
    return fallbackBaseRef.current;
  }, []);

  // ---------- persistence (idempotent batches, retried with backoff) ----------

  const flushPending = useCallback(async (): Promise<void> => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      while (pendingRef.current.length > 0) {
        const batch = pendingRef.current.slice(0, 50);
        let ok = false;
        let statusCode = 0; // 0 = network failure
        try {
          const res = await fetch(`/api/lectures/${lectureId}/transcript`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ segments: batch }),
          });
          ok = res.ok;
          statusCode = res.status;
        } catch {
          ok = false;
          statusCode = 0;
        }

        if (ok) {
          pendingRef.current = pendingRef.current.slice(batch.length);
          persistAttemptRef.current = 0;
          setPersistError(null);
          continue;
        }

        const fatal = statusCode >= 400 && statusCode < 500 && statusCode !== 429 && statusCode !== 408;
        if (fatal) {
          pendingRef.current = pendingRef.current.slice(batch.length);
          setPersistError(
            statusCode === 409
              ? "Transcript could not be saved because the lecture is no longer live."
              : "Transcript could not be saved (not authorized or invalid data).",
          );
          continue;
        }

        // Network / server problem: keep the queue, retry later.
        persistAttemptRef.current += 1;
        setPersistError("Saving the transcript is failing; retrying. Captions still reach students.");
        const delay = Math.min(2000 * 2 ** (persistAttemptRef.current - 1), 20000);
        if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
        persistTimerRef.current = setTimeout(() => {
          // Clear the handle first, otherwise schedulePersist() would think a flush is
          // still scheduled and never persist later segments.
          persistTimerRef.current = null;
          void flushPending();
        }, delay);
        break;
      }
    } finally {
      flushingRef.current = false;
    }
  }, [lectureId]);

  const schedulePersist = useCallback(() => {
    if (persistTimerRef.current) return;
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null;
      void flushPending();
    }, 300);
  }, [flushPending]);

  // ---------- results handling ----------

  const emitFinal = useCallback(
    (text: string, confidence: number | undefined, durationSec: number) => {
      const id = crypto.randomUUID();
      const offsetMs = Math.max(0, Math.round(Date.now() - getBaseMs() - durationSec * 1000));
      const segment: FinalSegment = { id, text, offsetMs, source: "SPEECH", confidence };

      setSegments((prev) => {
        const next = [...prev, segment];
        return next.length > MAX_SEGMENTS_IN_MEMORY ? next.slice(-MAX_SEGMENTS_IN_MEMORY) : next;
      });
      onFinalRef.current?.(segment);

      const payload: CaptionPayload = {
        id,
        text,
        offsetMs,
        source: "SPEECH",
        isFinal: true,
        sentAt: new Date().toISOString(),
      };
      publishRef
        .current(payload)
        .then(() => setPublishError(null))
        .catch(() =>
          setPublishError("A caption could not be delivered to students. Check the realtime connection."),
        );

      pendingRef.current.push({
        clientSegmentId: id,
        text,
        offsetMs,
        source: "SPEECH",
        isFinal: true,
      });
      schedulePersist();
    },
    [getBaseMs, schedulePersist],
  );

  const handleMessage = useCallback(
    (raw: unknown) => {
      if (typeof raw !== "string") return;
      let msg: DeepgramMessage;
      try {
        msg = JSON.parse(raw) as DeepgramMessage;
      } catch {
        return;
      }
      if (msg.type !== "Results") return;

      const alt = msg.channel?.alternatives?.[0];
      const transcript = alt?.transcript?.trim() ?? "";

      if (msg.is_final) {
        setInterimText("");
        if (transcript.length > 0) emitFinal(transcript, alt?.confidence, msg.duration ?? 0);
        return;
      }
      if (pausedRef.current) return;
      setInterimText(transcript); // interim: local state only, never published/persisted
    },
    [emitFinal],
  );

  // ---------- teardown / lifecycle helpers ----------

  const stopKeepAlive = useCallback(() => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const releaseMedia = useCallback(() => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    }
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
  }, []);

  const teardown = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    stopKeepAlive();
    const ws = wsRef.current;
    wsRef.current = null; // so its onclose handler ignores this close
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
    releaseMedia();
  }, [releaseMedia, stopKeepAlive]);

  const failFatal = useCallback(
    (code: TranscriptionErrorCode, message: string) => {
      desiredRef.current = "stopped";
      pausedRef.current = false;
      teardown();
      setInterimText("");
      setMicActive(false);
      setError({ code, message });
      setStatus("error");
    },
    [setStatus, teardown],
  );

  const scheduleReconnect = useCallback(() => {
    if (desiredRef.current !== "running") return;
    attemptRef.current += 1;
    if (attemptRef.current > MAX_RECONNECT_ATTEMPTS) {
      failFatal("SOCKET_FAILED", "Lost connection to the captioning service. Press Start to try again.");
      return;
    }
    setStatus("reconnecting");
    setInterimText("");
    const delay = Math.min(1000 * 2 ** (attemptRef.current - 1), 15000) + Math.random() * 500;
    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      void connectRef.current(true);
    }, delay);
  }, [failFatal, setStatus]);

  const fetchToken = useCallback(async (): Promise<string> => {
    let res: Response;
    try {
      res = await fetch("/api/deepgram/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId }),
        cache: "no-store",
      });
    } catch {
      throw new TokenFetchError("Network error while requesting a captioning token", true);
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      const retryable = res.status >= 500 || res.status === 429 || res.status === 408;
      throw new TokenFetchError(body?.error?.message ?? `Token request failed (${res.status})`, retryable);
    }
    const data = (await res.json().catch(() => null)) as { accessToken?: string } | null;
    if (!data?.accessToken) throw new TokenFetchError("Invalid token response", true);
    return data.accessToken;
  }, [lectureId]);

  const startRecorder = useCallback((ws: WebSocket) => {
    const stream = streamRef.current;
    if (!stream) return;
    // A fresh recorder per socket guarantees the first chunk carries the container header.
    const mimeType = pickMimeType();
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    rec.ondataavailable = (ev: BlobEvent) => {
      if (ev.data.size > 0 && ws.readyState === WebSocket.OPEN) ws.send(ev.data);
    };
    recorderRef.current = rec;
    rec.start(CHUNK_MS);
    // If we reconnect while paused, pause() flushes the header chunk and then stays silent.
    if (pausedRef.current) rec.pause();
  }, []);

  const connect = useCallback(
    async (isReconnect: boolean): Promise<void> => {
      if (desiredRef.current !== "running") return;
      setStatus(isReconnect ? "reconnecting" : "connecting");

      let token: string;
      try {
        token = await fetchToken(); // fresh token on every (re)connect
      } catch (e) {
        if (desiredRef.current !== "running") return;
        const err = e instanceof TokenFetchError ? e : new TokenFetchError("Token request failed", true);
        if (!err.retryable) {
          failFatal("TOKEN_FAILED", err.message);
        } else {
          scheduleReconnect();
        }
        return;
      }
      if (desiredRef.current !== "running") return;

      const track = streamRef.current?.getAudioTracks()[0];
      if (!track || track.readyState === "ended") {
        failFatal("MIC_DISCONNECTED", "The microphone was disconnected. Reconnect it and press Start.");
        return;
      }

      // Token auth through the WebSocket subprotocol: ["bearer", <temporary token>]
      const ws = new WebSocket(`${DEEPGRAM_URL}?${DEEPGRAM_PARAMS.toString()}`, ["bearer", token]);
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws || desiredRef.current !== "running") return;
        attemptRef.current = 0;
        setError(null);
        startRecorder(ws);
        stopKeepAlive();
        keepAliveRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "KeepAlive" }));
        }, KEEPALIVE_MS);
        setStatus(pausedRef.current ? "paused" : "live");
      };

      ws.onmessage = (ev: MessageEvent) => handleMessage(ev.data);

      ws.onerror = () => {
        /* a close event always follows; handled there */
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return; // intentional close or superseded
        wsRef.current = null;
        stopKeepAlive();
        const rec = recorderRef.current;
        recorderRef.current = null;
        if (rec && rec.state !== "inactive") {
          try {
            rec.stop();
          } catch {
            /* ignore */
          }
        }
        if (desiredRef.current === "running") scheduleReconnect();
      };
    },
    [failFatal, fetchToken, handleMessage, scheduleReconnect, setStatus, startRecorder, stopKeepAlive],
  );

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  // ---------- public controls ----------

  const start = useCallback(
    async (opts?: { startedAtMs?: number }): Promise<void> => {
      if (desiredRef.current === "running") return;
      setError(null);
      setPublishError(null);

      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError({
          code: "UNSUPPORTED",
          message: "Microphone access needs a secure (HTTPS) connection and a modern browser.",
        });
        setStatus("error");
        return;
      }
      if (typeof MediaRecorder === "undefined") {
        setError({ code: "UNSUPPORTED", message: "This browser cannot record audio. Try Chrome, Edge or Safari." });
        setStatus("error");
        return;
      }

      desiredRef.current = "running";
      pausedRef.current = false;
      attemptRef.current = 0;
      if (opts?.startedAtMs !== undefined) fallbackBaseRef.current = opts.startedAtMs;
      setStatus("connecting");

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        });
      } catch (e) {
        desiredRef.current = "stopped";
        const name = e instanceof DOMException ? e.name : "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setError({
            code: "MIC_DENIED",
            message: "Microphone permission was denied. Allow microphone access in your browser settings, then try again.",
          });
        } else if (name === "NotFoundError" || name === "OverconstrainedError") {
          setError({ code: "MIC_UNAVAILABLE", message: "No microphone was found. Connect one and try again." });
        } else {
          setError({ code: "MIC_UNAVAILABLE", message: "The microphone could not be started. It may be in use by another app." });
        }
        setStatus("error");
        return;
      }

      if (desiredRef.current !== "running") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      stream.getAudioTracks().forEach((t) => {
        t.onended = () => {
          if (desiredRef.current === "running") {
            failFatal("MIC_DISCONNECTED", "The microphone was disconnected. Reconnect it and press Start.");
          }
        };
      });
      setMicActive(true);
      await connect(false);
    },
    [connect, failFatal, setStatus],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== "live") return;
    pausedRef.current = true;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "Finalize" })); // flush words spoken just before pausing
    }
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = false;
    });
    const rec = recorderRef.current;
    if (rec && rec.state === "recording") rec.pause();
    setInterimText("");
    setMicActive(false);
    setStatus("paused"); // socket stays open; KeepAlive keeps the session healthy
  }, [setStatus]);

  const resume = useCallback(() => {
    if (statusRef.current !== "paused") return;
    pausedRef.current = false;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = true;
    });
    const rec = recorderRef.current;
    if (rec && rec.state === "paused") rec.resume();
    setMicActive(true);
    const ws = wsRef.current;
    setStatus(ws && ws.readyState === WebSocket.OPEN ? "live" : "reconnecting");
  }, [setStatus]);

  /** Flushes remaining speech, closes everything and persists what is queued. Safe to await. */
  const stop = useCallback(async (): Promise<void> => {
    if (desiredRef.current !== "running") {
      releaseMedia();
      setMicActive(false);
      return;
    }
    desiredRef.current = "stopped";
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    stopKeepAlive();

    const ws = wsRef.current;
    const rec = recorderRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      await new Promise<void>((resolve) => {
        let done = false;
        const forceTimer = setTimeout(() => {
          try {
            ws.close();
          } catch {
            /* ignore */
          }
          finish();
        }, 2000);
        function finish() {
          if (done) return;
          done = true;
          clearTimeout(forceTimer);
          resolve();
        }
        ws.addEventListener("close", finish);
        const sendClose = () => {
          try {
            ws.send(JSON.stringify({ type: "CloseStream" })); // Deepgram flushes final results, then closes
          } catch {
            finish();
          }
        };
        if (rec && rec.state !== "inactive") {
          rec.addEventListener("stop", sendClose, { once: true });
          try {
            rec.stop();
          } catch {
            sendClose();
          }
        } else {
          sendClose();
        }
      });
    }

    wsRef.current = null;
    releaseMedia();
    pausedRef.current = false;
    setInterimText("");
    setMicActive(false);
    setStatus("idle");

    // Persist everything still queued (the lecture is still LIVE at this point).
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    for (let i = 0; i < 60 && flushingRef.current; i += 1) await sleep(50);
    await flushPending();
  }, [flushPending, releaseMedia, setStatus, stopKeepAlive]);

  // Hard cleanup on unmount: never leave the mic open.
  useEffect(() => {
    return () => {
      desiredRef.current = "stopped";
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
      teardown();
    };
  }, [teardown]);

  return {
    status,
    micActive,
    interimText,
    segments,
    error,
    persistError,
    publishError,
    start,
    pause,
    resume,
    stop,
  };
}
