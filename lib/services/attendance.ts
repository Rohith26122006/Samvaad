import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const MAX_HEARTBEAT_SECONDS = 30;

/**
 * Upsert the Attendance row for a student who joins a LIVE lecture.
 * Throws Error("NOT_FOUND" | "FORBIDDEN" | "NOT_LIVE").
 */
export async function recordJoin(lectureId: string, studentId: string): Promise<void> {
  const lecture = await db.lecture.findUnique({
    where: { id: lectureId },
    select: { id: true, status: true, classroomId: true },
  });
  if (!lecture) throw new Error("NOT_FOUND");

  const member = await db.classroomMember.findUnique({
    where: { classroomId_studentId: { classroomId: lecture.classroomId, studentId } },
    select: { id: true },
  });
  if (!member) throw new Error("FORBIDDEN");
  if (lecture.status !== "LIVE") throw new Error("NOT_LIVE");

  const now = new Date();
  const key = { lectureId_studentId: { lectureId, studentId } };
  try {
    await db.attendance.upsert({
      where: key,
      // joinedAt is only set on first join (create branch)
      create: { lectureId, studentId, joinedAt: now, lastSeenAt: now },
      // Re-joins reset lastSeenAt so the offline gap is never credited.
      update: { lastSeenAt: now, leftAt: null },
    });
  } catch (e) {
    // Two concurrent first-joins can race on the unique constraint.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      await db.attendance.update({
        where: key,
        data: { lastSeenAt: now, leftAt: null },
      });
      return;
    }
    throw e;
  }
}

/**
 * Adds min(now - lastSeenAt, 30s) to secondsPresent. Ignored if the lecture is not LIVE
 * or the student has not joined.
 */
export async function recordHeartbeat(lectureId: string, studentId: string): Promise<void> {
  const lecture = await db.lecture.findUnique({
    where: { id: lectureId },
    select: { status: true },
  });
  if (!lecture || lecture.status !== "LIVE") return;

  const attendance = await db.attendance.findUnique({
    where: { lectureId_studentId: { lectureId, studentId } },
    select: { id: true, lastSeenAt: true },
  });
  if (!attendance) return;

  const now = new Date();
  const elapsed = (now.getTime() - attendance.lastSeenAt.getTime()) / 1000;
  const credit = Math.max(0, Math.min(Math.round(elapsed), MAX_HEARTBEAT_SECONDS));

  // Optimistic guard: only the heartbeat that observed this lastSeenAt may credit time,
  // so duplicate/concurrent beats can never double-count the same interval.
  await db.attendance.updateMany({
    where: { id: attendance.id, lastSeenAt: attendance.lastSeenAt },
    data: { secondsPresent: { increment: credit }, lastSeenAt: now },
  });
}

export type RosterRow = {
  studentId: string;
  name: string;
  email: string;
  secondsPresent: number;
  attendancePercentage: number; // fraction 0..1
  attended: boolean;
};

/**
 * Attendance roster for a lecture: every student enrolled by the time the lecture ended
 * (plus anyone with an attendance row), merged with their Attendance data.
 */
export async function getLectureAttendanceRoster(lectureId: string): Promise<RosterRow[]> {
  const lecture = await db.lecture.findUnique({
    where: { id: lectureId },
    select: { classroomId: true, actualEnd: true, scheduledEnd: true },
  });
  if (!lecture) throw new Error("NOT_FOUND");

  const cutoff = lecture.actualEnd ?? lecture.scheduledEnd;
  const members = await db.classroomMember.findMany({
    where: {
      classroomId: lecture.classroomId,
      OR: [{ joinedAt: { lte: cutoff } }, { student: { attendances: { some: { lectureId } } } }],
    },
    select: { student: { select: { id: true, name: true, email: true } } },
  });
  const attendances = await db.attendance.findMany({ where: { lectureId } });
  const byStudent = new Map(attendances.map((a) => [a.studentId, a]));

  return members
    .map(({ student }) => {
      const a = byStudent.get(student.id);
      return {
        studentId: student.id,
        name: student.name,
        email: student.email,
        secondsPresent: a?.secondsPresent ?? 0,
        attendancePercentage: a?.attendancePercentage ?? 0,
        attended: a?.attended ?? false,
      };
    })
    .sort((x, y) => x.name.localeCompare(y.name));
}
