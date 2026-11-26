import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertLectureAccess } from "@/lib/authz";
import {
  getApiUser,
  jsonError,
  mapAuthzError,
  readJson,
  unexpectedError,
} from "@/lib/realtime/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const segmentSchema = z.object({
  clientSegmentId: z.string().min(8).max(100),
  text: z.string().trim().min(1).max(2000),
  offsetMs: z.number().int().min(0).max(1000 * 60 * 60 * 24),
  source: z.enum(["SPEECH", "SIGN"]).default("SPEECH"),
  isFinal: z.boolean(),
});

const bodySchema = z.object({
  segments: z.array(segmentSchema).min(1).max(100),
});

// SECURITY: DB writes for transcripts happen only here: teacher owner only, lecture LIVE.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ lectureId: string }> },
) {
  const { lectureId } = await params;

  const user = await getApiUser();
  if (!user) return jsonError(401, "UNAUTHENTICATED", "Please sign in again");
  if (user.role !== "TEACHER") {
    return jsonError(403, "FORBIDDEN", "Only the teacher can save transcript segments");
  }

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return jsonError(400, "BAD_REQUEST", parsed.error.issues[0]?.message ?? "Invalid transcript payload");
  }

  try {
    const lecture = await assertLectureAccess(user, lectureId); // teacher must own the classroom
    if (lecture.classroom.teacherId !== user.id) {
      return jsonError(403, "FORBIDDEN", "You do not own this lecture");
    }
    if (lecture.status !== "LIVE") {
      return jsonError(409, "LECTURE_NOT_LIVE", "Transcript can only be saved while the lecture is live");
    }

    // Only final segments are persisted.
    const finals = parsed.data.segments.filter((s) => s.isFinal);
    if (finals.length === 0) {
      return NextResponse.json({ saved: 0, received: parsed.data.segments.length });
    }

    const base = lecture.actualStart ? lecture.actualStart.getTime() : null;
    const now = Date.now();

    // Idempotent via @@unique([lectureId, clientSegmentId]) + skipDuplicates.
    const result = await db.transcriptSegment.createMany({
      data: finals.map((s) => ({
        lectureId,
        clientSegmentId: s.clientSegmentId,
        text: s.text,
        offsetMs: s.offsetMs,
        source: s.source,
        isFinal: true,
        // Server-derived timestamp: clients cannot spoof wall-clock time.
        timestamp: new Date(base !== null ? base + s.offsetMs : now),
      })),
      skipDuplicates: true,
    });

    return NextResponse.json(
      { saved: result.count, received: parsed.data.segments.length },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const authz = mapAuthzError(error);
    if (authz) return authz;
    return unexpectedError("api/lectures/transcript", error);
  }
}
