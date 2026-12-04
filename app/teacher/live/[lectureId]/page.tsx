import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { getTranscript } from "@/lib/services/transcripts";
import { TeacherLiveRoom } from "@/components/live/teacher-live-room";

export const dynamic = "force-dynamic";

export default async function TeacherLiveRoomPage({
  params,
}: {
  params: Promise<{ lectureId: string }>;
}) {
  const { lectureId } = await params;
  const user = await requireRole("TEACHER");

  let lecture: Awaited<ReturnType<typeof assertLectureAccess>>;
  try {
    lecture = await assertLectureAccess(user, lectureId);
  } catch {
    notFound(); // FORBIDDEN and NOT_FOUND both look like 404 to the user
  }

  if (lecture.status === "COMPLETED") redirect(`/teacher/history/${lecture.id}`);
  if (lecture.status === "CANCELLED") redirect("/teacher/lectures");

  const existing = lecture.status === "LIVE" ? await getTranscript(lecture.id) : [];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <TeacherLiveRoom
        lecture={{
          id: lecture.id,
          title: lecture.title,
          description: lecture.description,
          status: lecture.status === "LIVE" ? "LIVE" : "SCHEDULED",
          actualStart: lecture.actualStart ? lecture.actualStart.toISOString() : null,
        }}
        classroomName={lecture.classroom.name}
        initialCaptions={existing.map((s) => ({
          id: s.clientSegmentId,
          text: s.text,
          source: s.source,
          offsetMs: s.offsetMs,
          author: s.author?.name ?? undefined,
        }))}
      />
    </div>
  );
}
