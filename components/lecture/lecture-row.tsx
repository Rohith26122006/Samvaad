import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Clock, School, Timer, UserRound } from "lucide-react";
import { FadeIn } from "@/components/lecture/fade-in";
import { LectureStatusBadge } from "@/components/lecture/lecture-status-badge";
import { LocalTime } from "@/components/lecture/local-time";
import { formatDuration, type LectureRowData } from "@/components/lecture/lecture-utils";

type Props = {
  lecture: LectureRowData;
  href?: string;
  actions?: ReactNode;
  showTeacher?: boolean;
  index?: number;
};

export function LectureRow({ lecture, href, actions, showTeacher = false, index = 0 }: Props) {
  return (
    <FadeIn index={index}>
      <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold">
              {href ? (
                <Link
                  href={href}
                  className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {lecture.title}
                </Link>
              ) : (
                lecture.title
              )}
            </h3>
            <LectureStatusBadge status={lecture.status} />
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <School className="size-4" aria-hidden="true" />
              <span className="sr-only">Classroom:</span>
              {lecture.classroom.name}
            </li>
            {showTeacher && lecture.classroom.teacher && (
              <li className="flex items-center gap-1.5">
                <UserRound className="size-4" aria-hidden="true" />
                <span className="sr-only">Teacher:</span>
                {lecture.classroom.teacher.name}
              </li>
            )}
            <li className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" />
              <span className="sr-only">Date:</span>
              <LocalTime value={lecture.scheduledStart} variant="date" />
            </li>
            <li className="flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" />
              <span className="sr-only">Start time:</span>
              <LocalTime value={lecture.scheduledStart} variant="time" />
            </li>
            <li className="flex items-center gap-1.5">
              <Timer className="size-4" aria-hidden="true" />
              <span className="sr-only">Duration:</span>
              {formatDuration(lecture.scheduledStart, lecture.scheduledEnd)}
            </li>
          </ul>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </article>
    </FadeIn>
  );
}
