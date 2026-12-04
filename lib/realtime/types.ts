// Shared (client + server safe) realtime contract. No secrets, no server-only imports.

export type CaptionSource = "SPEECH" | "SIGN";
export type ChatInputMode = "TEXT" | "SIGN";
export type LectureLiveState = "live" | "paused" | "ended";

export interface ChatMessagePayload {
  id: string;
  text: string;
  offsetMs: number;
  authorName: string;
  authorRole: "TEACHER" | "STUDENT";
  inputMode: ChatInputMode;
  sentAt: string; // ISO
}

export interface CaptionPayload {
  /** clientSegmentId (idempotency key, also the dedupe key on the client) */
  id: string;
  text: string;
  offsetMs: number;
  source: CaptionSource;
  isFinal: true;
  sentAt: string; // ISO
  /** Optional display name of the author (populated for SIGN captions). */
  author?: string;
}

export interface StatusPayload {
  state: LectureLiveState;
}

export const CAPTION_EVENT = "caption" as const;
export const STATUS_EVENT = "status" as const;
export const CHAT_EVENT = "chat" as const;

export const lectureChannelName = (lectureId: string): string => `lecture:${lectureId}`;

export type RealtimeConnectionState =
  | "initialized"
  | "connecting"
  | "connected"
  | "disconnected"
  | "suspended"
  | "closing"
  | "closed"
  | "failed";

export function parseCaptionPayload(data: unknown): CaptionPayload | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.id !== "string" || d.id.length === 0) return null;
  if (typeof d.text !== "string" || d.text.trim().length === 0) return null;
  if (typeof d.offsetMs !== "number" || !Number.isFinite(d.offsetMs)) return null;
  const source: CaptionSource = d.source === "SIGN" ? "SIGN" : "SPEECH";
  return {
    id: d.id,
    text: d.text,
    offsetMs: Math.max(0, Math.round(d.offsetMs)),
    source,
    isFinal: true,
    sentAt: typeof d.sentAt === "string" ? d.sentAt : new Date().toISOString(),
    author: typeof d.author === "string" && d.author.trim().length > 0 ? d.author : undefined,
  };
}

export function parseStatusPayload(data: unknown): StatusPayload | null {
  if (typeof data !== "object" || data === null) return null;
  const state = (data as Record<string, unknown>).state;
  if (state === "live" || state === "paused" || state === "ended") return { state };
  return null;
}

export function parseChatPayload(data: unknown): ChatMessagePayload | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.id !== "string" || d.id.length === 0) return null;
  if (typeof d.text !== "string" || d.text.trim().length === 0) return null;
  if (typeof d.offsetMs !== "number" || !Number.isFinite(d.offsetMs)) return null;
  if (typeof d.authorName !== "string" || d.authorName.trim().length === 0) return null;
  const authorRole = d.authorRole === "TEACHER" ? "TEACHER" : "STUDENT";
  const inputMode: ChatInputMode = d.inputMode === "SIGN" ? "SIGN" : "TEXT";
  return {
    id: d.id,
    text: d.text,
    offsetMs: Math.max(0, Math.round(d.offsetMs)),
    authorName: d.authorName,
    authorRole,
    inputMode,
    sentAt: typeof d.sentAt === "string" ? d.sentAt : new Date().toISOString(),
  };
}
