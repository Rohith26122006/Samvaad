import { getCurrentUser } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { db } from "@/lib/db";
import { getTranscript } from "@/lib/services/transcripts";
import { formatDateTime, formatDuration, formatOffset } from "@/components/transcript/format";
import { formatSignTranscriptLine } from "@/lib/sign/transcript-format";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ lectureId: string }> }) {
  const { lectureId } = await ctx.params;

  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  let lecture;
  try {
    lecture = await assertLectureAccess(user, lectureId);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "FORBIDDEN") return new Response("Forbidden", { status: 403 });
    if (msg === "NOT_FOUND") return new Response("Not found", { status: 404 });
    return new Response("Server error", { status: 500 });
  }

  const [segments, teacher] = await Promise.all([
    getTranscript(lectureId),
    db.user.findUnique({ where: { id: lecture.classroom.teacherId }, select: { name: true } }),
  ]);

  const start = lecture.actualStart ?? lecture.scheduledStart;
  const durationSeconds =
    lecture.actualStart && lecture.actualEnd
      ? Math.round((lecture.actualEnd.getTime() - lecture.actualStart.getTime()) / 1000)
      : null;

  const header = [
    `Title: ${lecture.title}`,
    `Classroom: ${lecture.classroom.name}`,
    `Teacher: ${teacher?.name ?? "Unknown"}`,
    `Date: ${formatDateTime(start)}`,
    `Duration: ${formatDuration(durationSeconds)}`,
    `Lines: ${segments.length}`,
    "",
    "----------------------------------------",
    "",
  ].join("\n");

  const body = segments
    .map((s) => (s.source === "SIGN" ? formatSignTranscriptLine(s) : `[${formatOffset(s.offsetMs)}] ${s.text}`))
    .join("\n");
  const content = `${header}${body}\n`;

  const slug =
    lecture.title
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase()
      .slice(0, 60) || "lecture";
  const filename = `${slug}-transcript.txt`;

  return new Response(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
