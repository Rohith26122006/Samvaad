import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, FileText, FileX, Users, XCircle } from "lucide-react";
import type { HistoryItem } from "@/lib/services/transcripts";
import { formatDateTime, formatDuration, formatPct } from "./format";

export function HistoryList({
  items,
  basePath,
  variant,
}: {
  items: HistoryItem[];
  basePath: "/student/history" | "/teacher/history";
  variant: "student" | "teacher";
}) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {items.map((l) => (
        <li key={l.id}>
          <Link
            href={`${basePath}/${l.id}`}
            className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">{l.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {l.classroomName} · {l.teacherName}
                </p>
              </div>
              {variant === "student" ? (
                l.myAttended ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Attended{l.myAttendancePct !== null ? ` · ${formatPct(l.myAttendancePct)}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300">
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Missed
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {l.attendedCount}/{l.enrolledCount} attended
                </span>
              )}
            </div>

            <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Date</dt>
                <dd>{formatDateTime(l.date)}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <dt className="sr-only">Duration</dt>
                <dd>{formatDuration(l.durationSeconds)}</dd>
              </div>
              <div className="flex items-center gap-1.5">
                {l.hasTranscript ? (
                  <FileText className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <FileX className="h-4 w-4" aria-hidden="true" />
                )}
                <dt className="sr-only">Transcript</dt>
                <dd>{l.hasTranscript ? `Transcript (${l.segmentCount} lines)` : "No transcript"}</dd>
              </div>
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
