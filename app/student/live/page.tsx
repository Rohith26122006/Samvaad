import Link from "next/link";
import { Captions, Radio } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { AutoRefresh } from "@/components/live/auto-refresh";
import { LiveEmptyState } from "@/components/live/live-empty-state";
import { LivePageHeader } from "@/components/live/live-page-header";

export const dynamic = "force-dynamic";

export default async function StudentLivePage() {
  const user = await requireRole("STUDENT");

  const lectures = await db.lecture.findMany({
    where: {
      status: "LIVE",
      classroom: { members: { some: { studentId: user.id } } },
    },
    include: { classroom: { include: { teacher: { select: { name: true } } } } },
    orderBy: { actualStart: "desc" },
  });

  return (
    <div className="mx-auto w-full max-w-3xl">
      <AutoRefresh intervalMs={4_000} />
      <LivePageHeader title="Live now" description="Lectures happening right now in your classrooms." />

      {lectures.length === 0 ? (
        <LiveEmptyState
          icon={<Captions className="size-6" aria-hidden="true" />}
          title="No live lectures right now"
          description="When a teacher starts a lecture in one of your classrooms, it will appear here automatically."
        />
      ) : (
        <ul className="space-y-3">
          {lectures.map((lecture) => (
            <li
              key={lecture.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-400/30 bg-red-500/5 p-4"
            >
              <div>
                <p className="flex items-center gap-2 font-semibold text-zinc-50">
                  <Radio className="size-4 animate-pulse text-red-400" aria-hidden="true" />
                  {lecture.title}
                </p>
                <p className="text-sm text-zinc-400">
                  {lecture.classroom.name} · {lecture.classroom.teacher.name}
                </p>
              </div>
              <Link
                href={`/student/live/${lecture.id}`}
                className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                Join captions
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
