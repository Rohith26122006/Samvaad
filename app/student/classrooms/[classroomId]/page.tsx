import { redirect } from "next/navigation";
import { CalendarX2, UserRound } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getClassroomDetail } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { LectureRow } from "@/components/lecture/lecture-row";
import { SectionHeading } from "@/components/classroom/section-heading";
import { LeaveClassroomButton } from "@/components/classroom/leave-classroom-button";

export default async function StudentClassroomDetailPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  await requireRole("STUDENT");
  const { classroomId } = await params;

  let detail: Awaited<ReturnType<typeof getClassroomDetail>>;
  try {
    detail = await getClassroomDetail(classroomId);
  } catch (error) {
    if (error instanceof Error && (error.message === "FORBIDDEN" || error.message === "NOT_FOUND")) {
      redirect("/student/classrooms");
    }
    throw error;
  }

  const { classroom, studentCount } = detail;
  const withClassroom = (lecture: (typeof classroom.lectures)[number]) => ({
    ...lecture,
    classroom: { id: classroom.id, name: classroom.name, teacher: { name: classroom.teacher.name } },
  });
  const upcoming = classroom.lectures
    .filter((l) => l.status === "SCHEDULED" || l.status === "LIVE")
    .map(withClassroom);
  const past = classroom.lectures
    .filter((l) => l.status === "COMPLETED")
    .reverse()
    .map(withClassroom);

  return (
    <div className="space-y-8">
      <PageHeader
        title={classroom.name}
        description={classroom.description ?? undefined}
        actions={<LeaveClassroomButton classroomId={classroom.id} classroomName={classroom.name} />}
      />

      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <UserRound className="size-4" aria-hidden="true" />
        Taught by <span className="font-medium text-foreground">{classroom.teacher.name}</span>
        <span aria-hidden="true">&middot;</span>
        {studentCount} {studentCount === 1 ? "student" : "students"}
      </p>

      <section aria-labelledby="upcoming-heading">
        <SectionHeading id="upcoming-heading" title="Upcoming lectures" />
        {upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No upcoming lectures"
            description="Your teacher hasn't scheduled anything yet."
          />
        ) : (
          <div className="space-y-3">
            {upcoming.map((lecture, i) => (
              <LectureRow
                key={lecture.id}
                lecture={lecture}
                index={i}
                href={lecture.status === "LIVE" ? `/student/live/${lecture.id}` : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading">
          <SectionHeading id="past-heading" title="Past lectures" />
          <div className="space-y-3">
            {past.map((lecture, i) => (
              <LectureRow
                key={lecture.id}
                lecture={lecture}
                index={i}
                href={`/student/history/${lecture.id}`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
