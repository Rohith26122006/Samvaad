"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChannelStateChange, ConnectionStateChange, InboundMessage, RealtimeChannel } from "@ably/pubsub-device";
import { createLectureAblyClient } from "@/lib/realtime/client";
import {
  CAPTION_EVENT,
  CHAT_EVENT,
  STATUS_EVENT,
  lectureChannelName,
  parseChatPayload,
  type CaptionPayload,
  type ChatMessagePayload,
  type RealtimeConnectionState,
  type StatusPayload,
} from "@/lib/realtime/types";

/**
 * Teacher-side Ably channel: publishes speech captions/status, tracks connected students
 * via presence, and listens to the ephemeral lecture Q&A chat (`CHAT_EVENT`).
 */
export function useTeacherChannel(lectureId: string) {
  const [connectionState, setConnectionState] = useState<RealtimeConnectionState>("initialized");
  const [studentCount, setStudentCount] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMessagePayload[]>([]);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const seenChatRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let disposed = false;
    seenChatRef.current = new Set();
    setChatMessages([]);
    const client = createLectureAblyClient(lectureId);
    const channel = client.channels.get(lectureChannelName(lectureId), {
      params: { rewind: "50" },
    });
    channelRef.current = channel;
    setConnectionState(client.connection.state as RealtimeConnectionState);

    const onConnection = (change: ConnectionStateChange) => {
      setConnectionState(change.current as RealtimeConnectionState);
      if (change.current === "connected") setError(null);
      else if (change.current === "failed") {
        setError(change.reason?.message ?? "Realtime connection failed");
      } else if (change.current === "disconnected" || change.current === "suspended") {
        setError(change.reason?.message ?? "Realtime connection lost. Reconnecting…");
      }
    };
    client.connection.on(onConnection);

    const refreshPresence = async () => {
      try {
        const members = await channel.presence.get();
        if (disposed) return;
        const ids = new Set<string>();
        for (const m of members) {
          const data = m.data as { role?: string } | null;
          if (data?.role === "student") ids.add(m.clientId);
        }
        setStudentCount(ids.size);
      } catch {
        /* transient; next presence event retries */
      }
    };

    channel.presence
      .subscribe(() => {
        void refreshPresence();
      })
      .catch(() => {
        /* closed during remount */
      });
    channel.on("attached", () => {
      void refreshPresence();
    });
    channel.on("failed", (change: ChannelStateChange) => {
      setError(change.reason?.message ?? "Not authorized for this lecture channel");
    });

    void channel
      .subscribe(CHAT_EVENT, (message: InboundMessage) => {
        const msg = parseChatPayload(message.data);
        if (!msg) return;
        if (seenChatRef.current.has(msg.id)) return;
        seenChatRef.current.add(msg.id);
        setChatMessages((prev) => [...prev, msg].sort((a, b) => a.offsetMs - b.offsetMs));
      })
      .catch(() => {
        /* closed during remount */
      });

    channel.presence
      .enter({ role: "teacher" })
      .then(() => refreshPresence())
      .catch(() => {
        /* e.g. closed during strict-mode remount */
      });

    return () => {
      disposed = true;
      channelRef.current = null;
      try {
        channel.unsubscribe();
        channel.presence.unsubscribe();
        client.connection.off(onConnection);
        client.close();
      } catch {
        /* ignore */
      }
    };
  }, [lectureId]);

  const publishCaption = useCallback(async (caption: CaptionPayload): Promise<void> => {
    const channel = channelRef.current;
    if (!channel) throw new Error("Realtime channel is not ready");
    await channel.publish(CAPTION_EVENT, caption);
  }, []);

  const publishStatus = useCallback(async (status: StatusPayload): Promise<void> => {
    const channel = channelRef.current;
    if (!channel) throw new Error("Realtime channel is not ready");
    await channel.publish(STATUS_EVENT, status);
  }, []);

  return { connectionState, studentCount, chatMessages, error, publishCaption, publishStatus };
}
