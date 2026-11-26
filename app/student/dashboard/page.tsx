import { Suspense } from "react";
import Link from "next/link";
import { CalendarX2, GraduationCap } from "lucide-react";
import { requireRole } from "@/lib/auth";
import {
  getRecentlyAttendedLectures,
  getUpcomingLecturesForStudent,
} from "@/lib/services/lectures";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { QuickJoinCard } from "@/components/classroom/quick-join-card";
import { SectionHeading } from "@/components/classroom/section-heading";
import { getInitials } from "@/components/classroom/classroom-utils";
import { LectureRow } from "@/components/lecture/lecture-row";
import GamificationSummary from "@/components/gamification/gamification-summary";

export default async function StudentDashboardPage() {
  const user = await requireRole("STUDENT");
  const [upcoming, attended] = await Promise.all([
    getUpcomingLecturesForStudent(user.id),
    getRecentlyAttendedLectures(user.id, 5),
  ]);
  const firstName = user.name.split(" ")[0] ?? user.name;

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        <Avatar className="size-14">
          <AvatarImage src={user.profileImage ?? undefined} alt="" />
          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome back, {firstName}</h1>
          <p className="text-muted-foreground">Here's what's coming up in your classrooms.</p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <QuickJoinCard />

          <section aria-labelledby="upcoming-heading">
            <SectionHeading
              id="upcoming-heading"
              title="Upcoming lectures"
              href="/student/lectures"
            />
            {upcoming.length === 0 ? (
              <EmptyState
                icon={CalendarX2}
                title="No upcoming lectures"
                description="When your teachers schedule lectures, they'll show up here."
                action={
                  <Button asChild variant="outline">
                    <Link href="/student/classrooms">View classrooms</Link>
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {upcoming.slice(0, 5).map((lecture, i) => (
                  <LectureRow
                    key={lecture.id}
                    lecture={lecture}
                    showTeacher
                    index={i}
                    href={lecture.status === "LIVE" ? `/student/live/${lecture.id}` : undefined}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="attended-heading">
            <SectionHeading
              id="attended-heading"
              title="Recently attended"
              href="/student/history"
              linkLabel="History"
            />
            {attended.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No attended lectures yet"
                description="Attend at least 70% of a lecture and it will appear here."
              />
            ) : (
              <div className="space-y-3">
                {attended.map(({ attendanceId, lecture }, i) => (
                  <LectureRow
                    key={attendanceId}
                    lecture={lecture}
                    showTeacher
                    index={i}
                    href={`/student/history/${lecture.id}`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside aria-label="Your progress">
          <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
            <GamificationSummary userId={user.id} />
          </Suspense>
        </aside>
      </div>
    </div>
  );
}
