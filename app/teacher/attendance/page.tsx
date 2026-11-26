import Link from "next/link";
import { ClipboardList, School } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLectureAttendanceRoster } from "@/lib/services/attendance";
import { AttendanceTable } from "@/components/transcript/attendance-table";
import { EmptyPanel, PageIntro } from "@/components/transcript/page-intro";
import { formatDateTime } from "@/components/transcript/format";

export const dynamic = "force-dynamic";

const pill = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-ring ${
    active
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border bg-card text-muted-foreground hover:text-foreground"
  }`;

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string; lectureId?: string }>;
}) {
  const user = await requireRole("TEACHER");
  const sp = await searchParams;

  const classrooms = await db.classroom.findMany({
    where: { teacherId: user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  if (classrooms.length === 0) {
    return (
      <div>
        <PageIntro title="Attendance" description="Per-lecture attendance for your classrooms." />
        <EmptyPanel
          icon={School}
          title="No classrooms yet"
          description="Create a classroom and run a lecture to start tracking attendance."
        />
      </div>
    );
  }

  // Only classrooms owned by this teacher are selectable.
  const classroom = classrooms.find((c) => c.id === sp.classroomId) ?? classrooms[0];

  const lectures = await db.lecture.findMany({
    where: { classroomId: classroom.id, status: "COMPLETED" },
    orderBy: [{ scheduledStart: "desc" }, { id: "desc" }],
    select: { id: true, title: true, actualStart: true, scheduledStart: true },
  });
  const lecture = lectures.find((l) => l.id === sp.lectureId) ?? lectures[0] ?? null;
  const roster = lecture ? await getLectureAttendanceRoster(lecture.id) : [];

  return (
    <div className="space-y-6">
      <PageIntro title="Attendance" description="Attendance percentage and status for each student, per lecture." />

      <nav aria-label="Classrooms" className="flex flex-wrap gap-2">
        {classrooms.map((c) => (
          <Link
            key={c.id}
            href={`/teacher/attendance?classroomId=${c.id}`}
            aria-current={c.id === classroom.id ? "page" : undefined}
            className={pill(c.id === classroom.id)}
          >
            {c.name}
          </Link>
        ))}
      </nav>

      {lectures.length === 0 ? (
        <EmptyPanel
          icon={ClipboardList}
          title="No completed lectures"
          description={`There are no completed lectures in ${classroom.name} yet.`}
        />
      ) : (
        <>
          <nav aria-label="Lectures" className="flex flex-wrap gap-2">
            {lectures.map((l) => (
              <Link
                key={l.id}
                href={`/teacher/attendance?classroomId=${classroom.id}&lectureId=${l.id}`}
                aria-current={lecture && l.id === lecture.id ? "page" : undefined}
                className={pill(!!lecture && l.id === lecture.id)}
              >
                {l.title} · {formatDateTime(l.actualStart ?? l.scheduledStart).split(",").slice(0, 2).join(",")}
              </Link>
            ))}
          </nav>

          {roster.length === 0 ? (
            <EmptyPanel icon={ClipboardList} title="No students" description="No students were enrolled for this lecture." />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {roster.filter((r) => r.attended).length} of {roster.length} students attended (70% presence required).
              </p>
              <AttendanceTable rows={roster} />
            </>
          )}
        </>
      )}
    </div>
  );
}
