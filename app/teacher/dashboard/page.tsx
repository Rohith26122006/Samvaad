import Link from "next/link";
import { CalendarClock, CalendarX2, CheckCircle2, History, Plus, School, UserPlus, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTeacherDashboardData } from "@/lib/services/lectures";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { LectureRow } from "@/components/lecture/lecture-row";
import { LectureActions } from "@/components/lecture/lecture-actions";
import { LocalTime } from "@/components/lecture/local-time";
import { SectionHeading } from "@/components/classroom/section-heading";

export default async function TeacherDashboardPage() {
  const user = await requireRole("TEACHER");
  const { totals, upcoming, completed, recentJoins } = await getTeacherDashboardData(user.id);

  const activity = [
    ...recentJoins.map((join) => ({
      id: `join-${join.id}`,
      kind: "join" as const,
      date: join.joinedAt,
      text: `${join.student.name} joined ${join.classroom.name}`,
    })),
    ...completed.flatMap((lecture) =>
      lecture.actualEnd
        ? [
            {
              id: `done-${lecture.id}`,
              kind: "completed" as const,
              date: lecture.actualEnd,
              text: `"${lecture.title}" was completed in ${lecture.classroom.name}`,
            },
          ]
        : []
    ),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 8);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0] ?? user.name}`}
        description="An overview of your classrooms and lectures."
        actions={
          <Button asChild>
            <Link href="/teacher/lectures/new">
              <Plus aria-hidden="true" /> Schedule lecture
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Classrooms" value={totals.classrooms} icon={School} />
        <StatCard label="Students" value={totals.students} icon={Users} />
        <StatCard label="Upcoming lectures" value={totals.upcomingLectures} icon={CalendarClock} />
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <section aria-labelledby="upcoming-heading">
            <SectionHeading id="upcoming-heading" title="Upcoming lectures" href="/teacher/lectures" />
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarX2}
                title="No upcoming lectures"
                description="Schedule your next lecture to get started."
                action={
                  <Button asChild variant="outline">
                    <Link href="/teacher/lectures/new">Schedule a lecture</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {upcoming.map((lecture, i) => (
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
            )}
          </section>

          <section aria-labelledby="completed-heading">
            <SectionHeading
              id="completed-heading"
              title="Recently completed"
              href="/teacher/history"
              linkLabel="History"
            />
            {completed.length === 0 ? (
              <EmptyState
                icon={History}
                title="No completed lectures yet"
                description="Completed lectures and their transcripts will appear here."
              />
            ) : (
              <div className="space-y-3">
                {completed.map((lecture, i) => (
                  <LectureRow
                    key={lecture.id}
                    lecture={lecture}
                    index={i}
                    href={`/teacher/history/${lecture.id}`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside aria-labelledby="activity-heading">
          <SectionHeading id="activity-heading" title="Recent activity" />
          {activity.length === 0 ? (
            <EmptyState
              icon={UserPlus}
              title="No activity yet"
              description="Student joins and completed lectures will show up here."
            />
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {activity.map((item) => (
                <li key={item.id} className="flex gap-3 p-3">
                  {item.kind === "join" ? (
                    <UserPlus className="mt-0.5 size-4 shrink-0 text-sky-400" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm">{item.text}</p>
                    <LocalTime value={item.date} className="text-xs text-muted-foreground" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
