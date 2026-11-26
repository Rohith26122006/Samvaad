import type { CaptionSource } from "@/lib/realtime/types";

/**
 * FUTURE BOUNDARY for caption producers (speech today, sign recognition later).
 * A provider produces text segments; the room wiring is responsible for publishing them to
 * the Ably channel `lecture:${lectureId}` ("caption" message) and persisting them through
 * POST /api/lectures/[lectureId]/transcript, tagged with the provider's `source`.
 *
 * Nothing here implements recognition, ML or gestures.
 */

export interface RecognitionSegment {
  text: string;
  offsetMs: number;
  confidence?: number;
  isFinal: boolean;
}

export interface RecognitionContext {
  lectureId: string;
  /** ISO time of Lecture.actualStart, if known */
  lectureStartedAt: string | null;
  /** Milliseconds since lecture start; use this for RecognitionSegment.offsetMs */
  getOffsetMs: () => number;
  /** Optional media input the room already has permission for (mic audio or camera video) */
  mediaStream?: MediaStream;
}

export interface CaptionSourceProvider {
  id: string;
  source: CaptionSource;
  start(ctx: RecognitionContext): Promise<void>;
  stop(): Promise<void>;
  onSegment(cb: (seg: RecognitionSegment) => void): void;
}
