import "server-only";
import type { Classroom, Lecture, User } from "@prisma/client";
import { db } from "@/lib/db";

/** Throws Error("NOT_FOUND") or Error("FORBIDDEN"). */
export async function assertTeacherOwnsClassroom(
  userId: string,
  classroomId: string,
): Promise<Classroom> {
  const classroom = await db.classroom.findUnique({ where: { id: classroomId } });
  if (!classroom) throw new Error("NOT_FOUND");
  if (classroom.teacherId !== userId) throw new Error("FORBIDDEN");
  return classroom;
}

export async function assertStudentInClassroom(
  userId: string,
  classroomId: string,
): Promise<Classroom> {
  const classroom = await db.classroom.findUnique({ where: { id: classroomId } });
  if (!classroom) throw new Error("NOT_FOUND");
  const membership = await db.classroomMember.findUnique({
    where: { classroomId_studentId: { classroomId, studentId: userId } },
    select: { id: true },
  });
  if (!membership) throw new Error("FORBIDDEN");
  return classroom;
}

/** Teacher: must own the classroom. Student: must be a member. */
export async function assertLectureAccess(
  user: User,
  lectureId: string,
): Promise<Lecture & { classroom: Classroom }> {
  const lecture = await db.lecture.findUnique({
    where: { id: lectureId },
    include: { classroom: true },
  });
  if (!lecture) throw new Error("NOT_FOUND");

  if (user.role === "TEACHER") {
    if (lecture.classroom.teacherId !== user.id) throw new Error("FORBIDDEN");
    return lecture;
  }

  const membership = await db.classroomMember.findUnique({
    where: {
      classroomId_studentId: { classroomId: lecture.classroomId, studentId: user.id },
    },
    select: { id: true },
  });
  if (!membership) throw new Error("FORBIDDEN");
  return lecture;
}
