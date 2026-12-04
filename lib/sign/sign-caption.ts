import { z } from "zod";

export const SIGN_TEXT_MAX = 80;

/** Letters/numbers/spaces/basic punctuation only, 1-80 chars after trimming. */
export const signCaptionSchema = z.object({
  clientSegmentId: z.string().uuid(),
  text: z
    .string()
    .trim()
    .min(1)
    .max(SIGN_TEXT_MAX)
    .regex(/^[\p{L}\p{N} .,!?'’:;-]+$/u, "Unsupported characters"),
});

export type CaptionPayload = {
  id: string;
  text: string;
  offsetMs: number;
  source: "SIGN";
  isFinal: true;
  sentAt: string;
  author: string;
};

export type LectureInfo = {
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
  actualStart: Date | null;
};
export type SegmentInfo = { clientSegmentId: string; text: string; offsetMs: number; timestamp: Date };
export type CreateSegmentResult =
  | { kind: "created"; segment: SegmentInfo }
  | { kind: "duplicate"; segment: SegmentInfo }
  /** Same clientSegmentId already used by a DIFFERENT author: refuse. */
  | { kind: "conflict" };

export type SignCaptionDeps = {
  rateLimit: (userId: string) => { ok: true } | { ok: false; retryAfterMs: number };
  /** Must throw Error("NOT_FOUND") / Error("FORBIDDEN") like lib/authz.assertLectureAccess. */
  assertLectureAccess: (lectureId: string) => Promise<LectureInfo>;
  createSegment: (input: {
    lectureId: string;
    clientSegmentId: string;
    text: string;
    timestamp: Date;
    offsetMs: number;
    authorId: string;
  }) => Promise<CreateSegmentResult>;
  publish: (lectureId: string, payload: CaptionPayload) => Promise<void>;
  now?: () => Date;
};

export type HandlerResult = { status: number; body: Record<string, unknown>; headers?: Record<string, string> };

/**
 * Pure request logic for POST /api/lectures/[lectureId]/sign-caption.
 * Check order: auth(401) -> rate limit(429) -> access(404/403) -> LIVE(409) -> body(422) -> persist -> publish.
 */
export async function handleSignCaption(
  input: { user: { id: string; name: string } | null; lectureId: string; body: unknown },
  deps: SignCaptionDeps,
): Promise<HandlerResult> {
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

  let lecture: LectureInfo;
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

  const parsed = signCaptionSchema.safeParse(input.body);
  if (!parsed.success) {
    return {
      status: 422,
      body: { error: "INVALID_BODY", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
    };
  }
  const { clientSegmentId, text } = parsed.data;

  const now = (deps.now ?? (() => new Date()))();
  const offsetMs = Math.max(0, now.getTime() - lecture.actualStart.getTime());

  const result = await deps.createSegment({
    lectureId,
    clientSegmentId,
    text,
    timestamp: now,
    offsetMs,
    authorId: user.id,
  });
  if (result.kind === "conflict") return { status: 409, body: { error: "DUPLICATE_ID_CONFLICT" } };

  const seg = result.segment;
  // On a duplicate we publish again from the STORED row: a retry may be the first delivery
  // that actually reached Ably. Clients dedupe captions by id, so this is harmless.
  const payload: CaptionPayload = {
    id: seg.clientSegmentId,
    text: seg.text,
    offsetMs: seg.offsetMs,
    source: "SIGN",
    isFinal: true,
    sentAt: seg.timestamp.toISOString(),
    author: user.name,
  };
  try {
    await deps.publish(lectureId, payload);
  } catch {
    return { status: 502, body: { error: "PUBLISH_FAILED", persisted: true } };
  }
  return {
    status: result.kind === "created" ? 201 : 200,
    body: { ok: true, id: seg.clientSegmentId, duplicate: result.kind === "duplicate", offsetMs: seg.offsetMs },
  };
}
