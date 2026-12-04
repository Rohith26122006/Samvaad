import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { handleLectureChat } from "@/lib/chat/lecture-chat";
import { publishLectureChat } from "@/lib/realtime/ably";
import { SlidingWindowLimiter } from "@/lib/sign/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Max 5 requests per 3 seconds per user (in-memory, per server instance). */
const limiter = new SlidingWindowLimiter(5, 3000);

/**
 * Publishes recognized ASL sign text into the temporary live lecture chat only.
 * Intentionally does NOT write to TranscriptSegment so lecture transcripts remain pure speech.
 */
export async function POST(req: Request, ctx: { params: Promise<{ lectureId: string }> }) {
  const { lectureId } = await ctx.params;
  const user = await getCurrentUser();

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }

  try {
    const result = await handleLectureChat(
      {
        user: user ? { id: user.id, name: user.name, role: user.role } : null,
        lectureId,
        body,
        defaultInputMode: "SIGN",
      },
      {
        rateLimit: (userId) => limiter.check(userId),
        assertLectureAccess: async (id) => {
          const lecture = await assertLectureAccess(user!, id);
          return { status: lecture.status, actualStart: lecture.actualStart };
        },
        publish: publishLectureChat,
      },
    );
    return NextResponse.json(result.body, { status: result.status, headers: result.headers });
  } catch (e) {
    console.error("sign-caption chat publish failed", e);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
