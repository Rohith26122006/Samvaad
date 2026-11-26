import { NextResponse } from "next/server";
import { z } from "zod";
import { assertLectureAccess } from "@/lib/authz";
import { recordHeartbeat, recordJoin } from "@/lib/services/attendance";
import {
  getApiUser,
  jsonError,
  mapAuthzError,
  readJson,
  unexpectedError,
} from "@/lib/realtime/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ event: z.enum(["join", "heartbeat"]) });

// SECURITY: students only, enrolled only (assertLectureAccess checks membership), lecture LIVE.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ lectureId: string }> },
) {
  const { lectureId } = await params;

  const user = await getApiUser();
  if (!user) return jsonError(401, "UNAUTHENTICATED", "Please sign in again");
  if (user.role !== "STUDENT") {
    return jsonError(403, "FORBIDDEN", "Only students record attendance");
  }

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST", "event must be 'join' or 'heartbeat'");

  try {
    const lecture = await assertLectureAccess(user, lectureId);
    if (lecture.status !== "LIVE") {
      return jsonError(409, "LECTURE_NOT_LIVE", "This lecture is not live");
    }

    if (parsed.data.event === "join") {
      await recordJoin(lectureId, user.id);
    } else {
      await recordHeartbeat(lectureId, user.id);
    }
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authz = mapAuthzError(error);
    if (authz) return authz;
    return unexpectedError("api/lectures/presence", error);
  }
}
