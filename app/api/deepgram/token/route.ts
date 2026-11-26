import { NextResponse } from "next/server";
import { z } from "zod";
import { assertLectureAccess } from "@/lib/authz";
import {
  getApiUser,
  jsonError,
  mapAuthzError,
  readJson,
  unexpectedError,
} from "@/lib/realtime/http";
import { DeepgramTokenError, mintDeepgramToken } from "@/lib/stt/deepgram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ lectureId: z.string().min(1) });

// SECURITY: teacher-only, lecture must be LIVE, response contains only the temporary token.
export async function POST(req: Request) {
  const user = await getApiUser();
  if (!user) return jsonError(401, "UNAUTHENTICATED", "Please sign in again");
  if (user.role !== "TEACHER") {
    return jsonError(403, "FORBIDDEN", "Only teachers can start captioning");
  }

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST", "lectureId is required");

  try {
    const lecture = await assertLectureAccess(user, parsed.data.lectureId); // teacher must own classroom
    if (lecture.status !== "LIVE") {
      return jsonError(409, "LECTURE_NOT_LIVE", "The lecture must be live to start captioning");
    }
    const token = await mintDeepgramToken();
    return NextResponse.json(token, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authz = mapAuthzError(error);
    if (authz) return authz;
    if (error instanceof DeepgramTokenError) {
      return jsonError(error.status, "STT_UNAVAILABLE", error.message);
    }
    return unexpectedError("api/deepgram/token", error);
  }
}
