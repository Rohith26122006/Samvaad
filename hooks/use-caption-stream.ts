"use client";

import { useEffect, useRef, useState } from "react";
import type { ChannelStateChange, ConnectionStateChange, InboundMessage } from "@ably/pubsub-device";
import { createLectureAblyClient } from "@/lib/realtime/client";
import {
  CAPTION_EVENT,
  CHAT_EVENT,
  STATUS_EVENT,
  lectureChannelName,
  parseCaptionPayload,
  parseChatPayload,
  parseStatusPayload,
  type CaptionPayload,
  type ChatMessagePayload,
  type LectureLiveState,
  type RealtimeConnectionState,
} from "@/lib/realtime/types";

const MAX_CAPTIONS = 1000;
const MAX_CHAT_MESSAGES = 300;

export interface UseCaptionStreamOptions {
  lectureId: string;
  enabled?: boolean;
  /** How many recent messages to rewind on join/re-attach (default 50) */
  historyCount?: number;
}

/**
 * Student-side Ably subscriber. Token grants subscribe + presence only, so a student client
 * cannot publish captions even if modified.
 * Rewind replays recent messages on every (re)attach; the dedupe-by-id set makes that safe
 * and also recovers anything missed during a short disconnect.
 */
export function useCaptionStream({
  lectureId,
  enabled = true,
  historyCount = 50,
}: UseCaptionStreamOptions) {
  const [captions, setCaptions] = useState<CaptionPayload[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessagePayload[]>([]);
  const [liveState, setLiveState] = useState<LectureLiveState | null>(null);
  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>("initialized");
  const [error, setError] = useState<string | null>(null);
  const [lastCaptionAt, setLastCaptionAt] = useState<number | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const seenChatRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!enabled) return;

    seenRef.current = new Set();
    seenChatRef.current = new Set();
    setCaptions([]);
    setChatMessages([]);
    setLiveState(null);
    setError(null);

    const client = createLectureAblyClient(lectureId);
    const channel = client.channels.get(lectureChannelName(lectureId), {
      params: { rewind: String(historyCount) },
    });
    setConnectionState(client.connection.state as RealtimeConnectionState);

    const onConnection = (change: ConnectionStateChange) => {
      setConnectionState(change.current as RealtimeConnectionState);
      if (change.current === "connected") setError(null);
      else if (change.current === "failed") {
        setError(change.reason?.message ?? "Could not connect to live captions");
      } else if (change.current === "disconnected" || change.current === "suspended") {
        setError("Connection to live captions lost. Reconnecting…");
      }
    };
    client.connection.on(onConnection);

    channel.on("failed", (change: ChannelStateChange) => {
      setError(change.reason?.message ?? "You are not allowed to view captions for this lecture");
    });

    void channel
      .subscribe(CAPTION_EVENT, (message: InboundMessage) => {
        const caption = parseCaptionPayload(message.data);
        if (!caption || caption.source === "SIGN") return;
        if (seenRef.current.has(caption.id)) return; // dedupe by caption id
        seenRef.current.add(caption.id);
        setLastCaptionAt(Date.now());
        setCaptions((prev) => {
          const next = [...prev, caption];
          next.sort((a, b) => a.offsetMs - b.offsetMs);
          return next.length > MAX_CAPTIONS ? next.slice(-MAX_CAPTIONS) : next;
        });
      })
      .catch(() => setError("Could not subscribe to live captions"));

    void channel
      .subscribe(CHAT_EVENT, (message: InboundMessage) => {
        const msg = parseChatPayload(message.data);
        if (!msg) return;
        if (seenChatRef.current.has(msg.id)) return;
        seenChatRef.current.add(msg.id);
        setChatMessages((prev) => {
          const next = [...prev, msg];
          next.sort((a, b) => a.offsetMs - b.offsetMs);
          return next.length > MAX_CHAT_MESSAGES ? next.slice(-MAX_CHAT_MESSAGES) : next;
        });
      })
      .catch(() => {
        /* non-fatal */
      });

    void channel
      .subscribe(STATUS_EVENT, (message: InboundMessage) => {
        const status = parseStatusPayload(message.data);
        if (status) setLiveState(status.state);
      })
      .catch(() => setError("Could not subscribe to lecture status"));

    channel.presence.enter({ role: "student" }).catch(() => {
      /* presence is best-effort for the teacher's viewer count */
    });

    return () => {
      try {
        channel.unsubscribe();
        client.connection.off(onConnection);
        client.close();
      } catch {
        /* ignore */
      }
    };
  }, [lectureId, enabled, historyCount]);

  return {
    captions,
    chatMessages,
    liveState,
    connectionState,
    isConnected: connectionState === "connected",
    error,
    lastCaptionAt,
  };
}
