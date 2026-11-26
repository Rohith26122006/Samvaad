import type { LectureStatus } from "@prisma/client";

export type LectureRowData = {
  id: string;
  title: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  status: LectureStatus;
  classroom: { id: string; name: string; teacher?: { name: string } | null };
};

export function formatDuration(start: Date | string, end: Date | string): string {
  const minutes = Math.max(
    0,
    Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000)
  );
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

/** Formats a date as the value format required by <input type="datetime-local"> (browser local time). */
export function toLocalInputValue(date: Date | string): string {
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
