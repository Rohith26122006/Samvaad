import Link from "next/link";
import { CalendarX2, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getLecturesForTeacher } from "@/lib/services/lectures";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/classroom/section-heading";
import { LectureRow } from "@/components/lecture/lecture-row";
import { LectureActions } from "@/components/lecture/lecture-actions";

export default async function TeacherLecturesPage() {
  const user = await requireRole("TEACHER");
  const lectures = await getLecturesForTeacher(user.id); // ascending by scheduledStart

  const groups = [
    { id: "live", title: "Live now", items: lectures.filter((l) => l.status === "LIVE") },
    { id: "scheduled", title: "Scheduled", items: lectures.filter((l) => l.status === "SCHEDULED") },
    {
      id: "completed",
      title: "Completed",
      items: lectures.filter((l) => l.status === "COMPLETED").reverse(),
    },
    {
      id: "cancelled",
      title: "Cancelled",
      items: lectures.filter((l) => l.status === "CANCELLED").reverse(),
    },
  ].filter((group) => group.items.length > 0);

  const scheduleButton = (
    <Button asChild>
      <Link href="/teacher/lectures/new">
        <Plus aria-hidden="true" /> Schedule lecture
      </Link>
    </Button>
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Lecture schedule"
        description="Plan, start and manage your lectures."
        actions={scheduleButton}
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="No lectures yet"
          description="Schedule your first lecture to see it here."
          action={scheduleButton}
        />
      ) : (
        groups.map((group) => (
          <section key={group.id} aria-labelledby={`${group.id}-heading`}>
            <SectionHeading id={`${group.id}-heading`} title={`${group.title} (${group.items.length})`} />
            <div className="space-y-3">
              {group.items.map((lecture, i) => (
                <LectureRow
                  key={lecture.id}
                  lecture={lecture}
                  index={i}
                  actions={
                    <LectureActions
                      lectureId={lecture.id}
                      title={lecture.title}
                      status={lecture.status}
                    />
                  }
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
