import { NextResponse } from "next/server";
import { z } from "zod";
import { assertLectureAccess } from "@/lib/authz";
import { createLectureTokenRequest } from "@/lib/realtime/ably";
import {
  getApiUser,
  jsonError,
  mapAuthzError,
  readJson,
  unexpectedError,
} from "@/lib/realtime/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ lectureId: z.string().min(1) });

export async function POST(req: Request) {
  const user = await getApiUser();
  if (!user) return jsonError(401, "UNAUTHENTICATED", "Please sign in again");

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return jsonError(400, "BAD_REQUEST", "lectureId is required");

  try {
    // Teacher: must own the classroom. Student: must be a member (else FORBIDDEN -> 403).
    const lecture = await assertLectureAccess(user, parsed.data.lectureId);
    const isTeacher = user.role === "TEACHER" && lecture.classroom.teacherId === user.id;
    if (user.role === "TEACHER" && !isTeacher) {
      return jsonError(403, "FORBIDDEN", "You do not have access to this lecture");
    }

    const tokenRequest = await createLectureTokenRequest({
      userId: user.id,
      lectureId: lecture.id,
      isTeacher,
    });
    return NextResponse.json(tokenRequest, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const authz = mapAuthzError(error);
    if (authz) return authz;
    if (error instanceof Error && error.message === "ABLY_NOT_CONFIGURED") {
      return jsonError(500, "REALTIME_NOT_CONFIGURED", "Realtime service is not configured");
    }
    return unexpectedError("api/ably/token", error);
  }
}
