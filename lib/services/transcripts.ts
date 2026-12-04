import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type TranscriptSegmentWithAuthor = Prisma.TranscriptSegmentGetPayload<{
  include: { author: { select: { name: true } } };
}>;

export async function getTranscript(lectureId: string): Promise<TranscriptSegmentWithAuthor[]> {
  return db.transcriptSegment.findMany({
    where: { lectureId, source: "SPEECH" },
    include: { author: { select: { name: true } } },
    orderBy: [{ offsetMs: "asc" }, { createdAt: "asc" }],
  });
}

export type HistoryItem = {
  id: string;
  title: string;
  classroomId: string;
  classroomName: string;
  teacherName: string;
  date: Date;
  durationSeconds: number | null;
  segmentCount: number;
  hasTranscript: boolean;
  enrolledCount: number;
  attendedCount: number;
  /** Student view only: null for teacher view. */
  myAttended: boolean | null;
  myAttendancePct: number | null; // fraction 0..1
};

const baseSelect = {
  id: true,
  title: true,
  scheduledStart: true,
  actualStart: true,
  actualEnd: true,
  classroom: {
    select: {
      id: true,
      name: true,
      teacher: { select: { name: true } },
      _count: { select: { members: true } },
    },
  },
  _count: {
    select: {
      segments: { where: { source: "SPEECH" } },
      attendances: { where: { attended: true } },
    },
  },
} satisfies Prisma.LectureSelect;

type BaseRow = Prisma.LectureGetPayload<{ select: typeof baseSelect }>;

function toItem(l: BaseRow, mine?: { attended: boolean; attendancePercentage: number } | null): HistoryItem {
  return {
    id: l.id,
    title: l.title,
    classroomId: l.classroom.id,
    classroomName: l.classroom.name,
    teacherName: l.classroom.teacher.name,
    date: l.actualStart ?? l.scheduledStart,
    durationSeconds:
      l.actualStart && l.actualEnd
        ? Math.max(0, Math.round((l.actualEnd.getTime() - l.actualStart.getTime()) / 1000))
        : null,
    segmentCount: l._count.segments,
    hasTranscript: l._count.segments > 0,
    enrolledCount: l.classroom._count.members,
    attendedCount: l._count.attendances,
    myAttended: mine === undefined ? null : (mine?.attended ?? false),
    myAttendancePct: mine === undefined ? null : (mine?.attendancePercentage ?? 0),
  };
}

/** COMPLETED lectures of classrooms the student is enrolled in, newest first. */
export async function getLectureHistoryForStudent(userId: string): Promise<HistoryItem[]> {
  const rows = await db.lecture.findMany({
    where: { status: "COMPLETED", classroom: { members: { some: { studentId: userId } } } },
    orderBy: [{ scheduledStart: "desc" }, { id: "desc" }],
    select: {
      ...baseSelect,
      attendances: {
        where: { studentId: userId },
        select: { attended: true, attendancePercentage: true },
      },
    },
  });
  return rows.map((r) => toItem(r, r.attendances[0] ?? null));
}

/** COMPLETED lectures of classrooms taught by the teacher, newest first. */
export async function getLectureHistoryForTeacher(userId: string): Promise<HistoryItem[]> {
  const rows = await db.lecture.findMany({
    where: { status: "COMPLETED", classroom: { teacherId: userId } },
    orderBy: [{ scheduledStart: "desc" }, { id: "desc" }],
    select: baseSelect,
  });
  return rows.map((r) => toItem(r));
}
