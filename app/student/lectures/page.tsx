import Link from "next/link";
import { CalendarX2, Radio } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getUpcomingLecturesForStudent } from "@/lib/services/lectures";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { LectureRow } from "@/components/lecture/lecture-row";

export default async function StudentLecturesPage() {
  const user = await requireRole("STUDENT");
  const lectures = await getUpcomingLecturesForStudent(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Upcoming lectures"
        description="Lectures scheduled across all of your classrooms."
      />
      {lectures.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="Nothing scheduled"
          description="When a teacher schedules a lecture, it will show up here."
          action={
            <Button asChild variant="outline">
              <Link href="/student/classrooms">View classrooms</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {lectures.map((lecture, i) => (
            <LectureRow
              key={lecture.id}
              lecture={lecture}
              showTeacher
              index={i}
              actions={
                lecture.status === "LIVE" ? (
                  <Button asChild size="sm">
                    <Link href={`/student/live/${lecture.id}`}>
                      <Radio aria-hidden="true" /> Join live
                    </Link>
                  </Button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
