import { z } from "zod";
import type { ChatInputMode, ChatMessagePayload } from "@/lib/realtime/types";

export const CHAT_TEXT_MAX = 500;

export const lectureChatSchema = z
  .object({
    clientMessageId: z.string().uuid().optional(),
    clientSegmentId: z.string().uuid().optional(),
    text: z.string().trim().min(1, "Message cannot be empty").max(CHAT_TEXT_MAX),
    inputMode: z.enum(["TEXT", "SIGN"]).optional(),
  })
  .refine((v) => Boolean(v.clientMessageId || v.clientSegmentId), {
    message: "clientMessageId is required",
    path: ["clientMessageId"],
  });

export type LectureChatUser = {
  id: string;
  name: string;
  role: "TEACHER" | "STUDENT";
};

export type LectureChatInfo = {
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
  actualStart: Date | null;
};

export type LectureChatDeps = {
  rateLimit: (userId: string) => { ok: true } | { ok: false; retryAfterMs: number };
  assertLectureAccess: (lectureId: string) => Promise<LectureChatInfo>;
  publish: (lectureId: string, payload: ChatMessagePayload) => Promise<void>;
  now?: () => Date;
};

export type ChatHandlerResult = {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
};

/**
 * Pure handler for temporary live lecture Q&A / class chat (typed or ASL sign-to-text).
 * Messages are ONLY broadcast over realtime Ably while the lecture is LIVE and are NEVER
 * written to the lecture transcript table, keeping TranscriptSegment speech-only for AI Q&A.
 */
export async function handleLectureChat(
  input: {
    user: LectureChatUser | null;
    lectureId: string;
    body: unknown;
    defaultInputMode?: ChatInputMode;
  },
  deps: LectureChatDeps,
): Promise<ChatHandlerResult> {
  const { user, lectureId } = input;
  if (!user) return { status: 401, body: { error: "UNAUTHORIZED" } };

  const rl = deps.rateLimit(user.id);
  if (!rl.ok) {
    return {
      status: 429,
      body: { error: "RATE_LIMITED" },
      headers: { "Retry-After": String(Math.max(1, Math.ceil(rl.retryAfterMs / 1000))) },
    };
  }

  let lecture: LectureChatInfo;
  try {
    lecture = await deps.assertLectureAccess(lectureId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "NOT_FOUND") return { status: 404, body: { error: "NOT_FOUND" } };
    if (msg === "FORBIDDEN") return { status: 403, body: { error: "FORBIDDEN" } };
    throw e;
  }

  if (lecture.status !== "LIVE" || !lecture.actualStart) {
    return { status: 409, body: { error: "LECTURE_NOT_LIVE" } };
  }

  const parsed = lectureChatSchema.safeParse(input.body);
  if (!parsed.success) {
    return {
      status: 422,
      body: {
        error: "INVALID_BODY",
        issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    };
  }

  const id = parsed.data.clientMessageId ?? parsed.data.clientSegmentId!;
  const inputMode: ChatInputMode = parsed.data.inputMode ?? input.defaultInputMode ?? "TEXT";
  const now = (deps.now ?? (() => new Date()))();
  const offsetMs = Math.max(0, now.getTime() - lecture.actualStart.getTime());

  const payload: ChatMessagePayload = {
    id,
    text: parsed.data.text,
    offsetMs,
    authorName: user.name,
    authorRole: user.role,
    inputMode,
    sentAt: now.toISOString(),
  };

  try {
    await deps.publish(lectureId, payload);
  } catch {
    return { status: 502, body: { error: "PUBLISH_FAILED" } };
  }

  return { status: 201, body: { ok: true, id, offsetMs, message: payload } };
}
