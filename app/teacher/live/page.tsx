import Link from "next/link";
import { Radio, Video } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { LiveEmptyState } from "@/components/live/live-empty-state";
import { LivePageHeader } from "@/components/live/live-page-header";
import { LocalTime } from "@/components/live/local-time";
import { StartLectureButton } from "@/components/live/start-lecture-button";

export const dynamic = "force-dynamic";

export default async function TeacherLivePage() {
  const user = await requireRole("TEACHER");

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const lectures = await db.lecture.findMany({
    where: {
      classroom: { teacherId: user.id },
      OR: [
        { status: "LIVE" },
        { status: "SCHEDULED", scheduledStart: { gte: startOfDay, lt: endOfDay } },
      ],
    },
    include: { classroom: { select: { name: true } } },
    orderBy: { scheduledStart: "asc" },
  });

  const live = lectures.filter((l) => l.status === "LIVE");
  const scheduled = lectures.filter((l) => l.status === "SCHEDULED");

  return (
    <div className="mx-auto w-full max-w-4xl">
      <LivePageHeader title="Go live" description="Start a lecture or reopen one that is already in progress." />

      {lectures.length === 0 ? (
        <LiveEmptyState
          icon={<Video className="size-6" aria-hidden="true" />}
          title="No lectures to run today"
          description="Schedule a lecture and it will show up here when it is time to teach."
        />
      ) : (
        <div className="space-y-8">
          {live.length > 0 && (
            <section aria-labelledby="live-now">
              <h2 id="live-now" className="mb-3 text-sm font-semibold uppercase tracking-wide text-red-300">
                Live now
              </h2>
              <ul className="space-y-3">
                {live.map((lecture) => (
                  <li
                    key={lecture.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-400/30 bg-red-500/5 p-4"
                  >
                    <div>
                      <p className="flex items-center gap-2 font-semibold text-zinc-50">
                        <Radio className="size-4 animate-pulse text-red-400" aria-hidden="true" />
                        {lecture.title}
                      </p>
                      <p className="text-sm text-zinc-400">{lecture.classroom.name}</p>
                    </div>
                    <Link
                      href={`/teacher/live/${lecture.id}`}
                      className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {scheduled.length > 0 && (
            <section aria-labelledby="scheduled-today">
              <h2 id="scheduled-today" className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-400">
                Scheduled today
              </h2>
              <ul className="space-y-3">
                {scheduled.map((lecture) => (
                  <li
                    key={lecture.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-4"
                  >
                    <div>
                      <p className="font-semibold text-zinc-50">{lecture.title}</p>
                      <p className="text-sm text-zinc-400">
                        {lecture.classroom.name} · <LocalTime iso={lecture.scheduledStart.toISOString()} /> –{" "}
                        <LocalTime iso={lecture.scheduledEnd.toISOString()} />
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <Link
                        href={`/teacher/live/${lecture.id}`}
                        className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                      >
                        Open
                      </Link>
                      <StartLectureButton lectureId={lecture.id} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
