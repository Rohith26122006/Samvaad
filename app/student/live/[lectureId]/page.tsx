import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { assertLectureAccess } from "@/lib/authz";
import { StudentLiveRoom } from "@/components/live/student-live-room";

export const dynamic = "force-dynamic";

export default async function StudentLiveRoomPage({
  params,
}: {
  params: Promise<{ lectureId: string }>;
}) {
  const { lectureId } = await params;
  const user = await requireRole("STUDENT");

  let lecture: Awaited<ReturnType<typeof assertLectureAccess>>;
  try {
    lecture = await assertLectureAccess(user, lectureId); // student must be enrolled
  } catch {
    notFound();
  }

  const teacher = await db.user.findUnique({
    where: { id: lecture.classroom.teacherId },
    select: { name: true },
  });

  return (
    <div className="mx-auto w-full max-w-5xl">
      <StudentLiveRoom
        lecture={{ id: lecture.id, title: lecture.title, status: lecture.status }}
        classroomName={lecture.classroom.name}
        teacherName={teacher?.name ?? "Your teacher"}
      />
    </div>
  );
}
