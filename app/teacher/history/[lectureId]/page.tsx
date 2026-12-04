import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, FileX, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { getTranscript } from "@/lib/services/transcripts";
import { getLectureAttendanceRoster } from "@/lib/services/attendance";
import { TranscriptViewer } from "@/components/transcript/transcript-viewer";
import { DownloadButton } from "@/components/transcript/download-button";
import { AttendanceTable } from "@/components/transcript/attendance-table";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";
import { formatDateTime, formatDuration } from "@/components/transcript/format";

export const dynamic = "force-dynamic";

export default async function TeacherHistoryDetailPage({
  params,
}: {
  params: Promise<{ lectureId: string }>;
}) {
  const { lectureId } = await params;
  const user = await requireRole("TEACHER");

  let lecture;
  try {
    lecture = await assertLectureAccess(user, lectureId);
  } catch {
    notFound();
  }
  if (lecture.status !== "COMPLETED") notFound();

  const [segments, roster] = await Promise.all([getTranscript(lectureId), getLectureAttendanceRoster(lectureId)]);

  const start = lecture.actualStart ?? lecture.scheduledStart;
  const durationSeconds =
    lecture.actualStart && lecture.actualEnd
      ? Math.round((lecture.actualEnd.getTime() - lecture.actualStart.getTime()) / 1000)
      : null;
  const attendedCount = roster.filter((r) => r.attended).length;

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/teacher/history"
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
        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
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
            <Users className="h-4 w-4" aria-hidden="true" />
            <dt className="sr-only">Attendance</dt>
            <dd>
              {attendedCount} of {roster.length} students attended
            </dd>
          </div>
        </dl>
      </div>

      <section aria-labelledby="transcript-heading">
        <h2 id="transcript-heading" className="mb-3 text-lg font-semibold text-foreground">
          Transcript
        </h2>
        {segments.length === 0 ? (
          <EmptyPanel
            icon={FileX}
            title="No transcript for this lecture"
            description="Nothing was captured during this lecture."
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
      </section>

      <section aria-labelledby="attendance-heading">
        <h2 id="attendance-heading" className="mb-3 text-lg font-semibold text-foreground">
          Attendance summary
        </h2>
        {roster.length === 0 ? (
          <EmptyPanel icon={Users} title="No students enrolled" description="No students were enrolled in this classroom." />
        ) : (
          <AttendanceTable rows={roster} />
        )}
      </section>
    </div>
  );
}
