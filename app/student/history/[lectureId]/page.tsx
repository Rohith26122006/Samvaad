import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock, FileX, UserRound, XCircle } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { db } from "@/lib/db";
import { getTranscript } from "@/lib/services/transcripts";
import { TranscriptViewer } from "@/components/transcript/transcript-viewer";
import { DownloadButton } from "@/components/transcript/download-button";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";
import { formatDateTime, formatDuration, formatPct } from "@/components/transcript/format";

export const dynamic = "force-dynamic";

export default async function StudentHistoryDetailPage({
  params,
}: {
  params: Promise<{ lectureId: string }>;
}) {
  const { lectureId } = await params;
  const user = await requireRole("STUDENT");

  let lecture;
  try {
    lecture = await assertLectureAccess(user, lectureId);
  } catch {
    notFound();
  }
  if (lecture.status !== "COMPLETED") notFound();

  const [segments, teacher, attendance] = await Promise.all([
    getTranscript(lectureId),
    db.user.findUnique({ where: { id: lecture.classroom.teacherId }, select: { name: true } }),
    db.attendance.findUnique({
      where: { lectureId_studentId: { lectureId, studentId: user.id } },
      select: { attended: true, attendancePercentage: true },
    }),
  ]);

  const start = lecture.actualStart ?? lecture.scheduledStart;
  const durationSeconds =
    lecture.actualStart && lecture.actualEnd
      ? Math.round((lecture.actualEnd.getTime() - lecture.actualStart.getTime()) / 1000)
      : null;

  return (
    <div>
      <Link
        href="/student/history"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to history
      </Link>

      <PageIntro
        title={lecture.title}
        description={lecture.classroom.name}
        actions={<DownloadButton lectureId={lectureId} disabled={segments.length === 0} />}
      />

      <dl className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <UserRound className="h-4 w-4" aria-hidden="true" />
          <dt className="sr-only">Teacher</dt>
          <dd>{teacher?.name ?? "Unknown teacher"}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          <dt className="sr-only">Date</dt>
          <dd>{formatDateTime(start)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <Clock className="h-4 w-4" aria-hidden="true" />
          <dt className="sr-only">Duration</dt>
          <dd>{formatDuration(durationSeconds)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          {attendance?.attended ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          ) : (
            <XCircle className="h-4 w-4 text-rose-400" aria-hidden="true" />
          )}
          <dt className="sr-only">Your attendance</dt>
          <dd>
            {attendance?.attended ? "Attended" : "Missed"}
            {attendance ? ` · ${formatPct(attendance.attendancePercentage)} present` : ""}
          </dd>
        </div>
      </dl>

      {segments.length === 0 ? (
        <EmptyPanel
          icon={FileX}
          title="No transcript for this lecture"
          description="Nothing was captured during this lecture, so there is no transcript to show."
        />
      ) : (
        <TranscriptViewer
          segments={segments.map((s) => ({
            id: s.id,
            text: s.text,
            offsetMs: s.offsetMs,
            source: s.source,
            author: s.author?.name ?? undefined,
          }))}
        />
      )}
    </div>
  );
}
