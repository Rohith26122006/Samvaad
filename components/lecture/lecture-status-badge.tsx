import type { LectureStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<LectureStatus, { label: string; className: string }> = {
  SCHEDULED: { label: "Scheduled", className: "border-sky-500/40 bg-sky-500/10 text-sky-300" },
  LIVE: { label: "Live", className: "border-red-500/40 bg-red-500/10 text-red-300" },
  COMPLETED: {
    label: "Completed",
    className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  },
  CANCELLED: { label: "Cancelled", className: "border-zinc-500/40 bg-zinc-500/10 text-zinc-400" },
};

export function LectureStatusBadge({ status }: { status: LectureStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", style.className)}>
      {status === "LIVE" && (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex size-2 rounded-full bg-red-500" />
        </span>
      )}
      {style.label}
    </Badge>
  );
}
