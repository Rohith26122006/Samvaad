"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole, requireUser } from "@/lib/auth";
import { assertLectureAccess, assertTeacherOwnsClassroom } from "@/lib/authz";
import { finalizeLecture } from "@/lib/services/gamification";
import { lectureSchema } from "@/lib/validations/lecture";
import { failure, zodFieldErrors, type ActionResult } from "@/lib/validations/action";

async function requireSelf(role: "STUDENT" | "TEACHER", userId: string) {
  const user = await requireRole(role);
  if (user.id !== userId) throw new Error("FORBIDDEN");
  return user;
}

async function loadOwnedLecture(teacherId: string, lectureId: string) {
  const lecture = await db.lecture.findUnique({ where: { id: lectureId } });
  if (!lecture) throw new Error("NOT_FOUND");
  await assertTeacherOwnsClassroom(teacherId, lecture.classroomId);
  return lecture;
}

function revalidateLectureViews(classroomId?: string) {
  revalidatePath("/teacher/lectures");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/student/lectures");
  revalidatePath("/student/dashboard");
  if (classroomId) {
    revalidatePath(`/teacher/classrooms/${classroomId}`);
    revalidatePath(`/student/classrooms/${classroomId}`);
  }
}

export async function createLecture(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireRole("TEACHER");
    const parsed = lectureSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: "Please fix the highlighted fields.",
        fieldErrors: zodFieldErrors(parsed.error),
      };
    }
    await assertTeacherOwnsClassroom(user.id, parsed.data.classroomId);
    const lecture = await db.lecture.create({
      data: parsed.data,
      select: { id: true, classroomId: true },
    });
    revalidateLectureViews(lecture.classroomId);
    return { ok: true, data: { id: lecture.id }, message: "Lecture scheduled" };
  } catch (error) {
    return failure(error);
  }
}

export async function updateLecture(
  lectureId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireRole("TEACHER");
    const lecture = await loadOwnedLecture(user.id, lectureId);

    if (lecture.status === "CANCELLED" || lecture.status === "COMPLETED") {
      return { ok: false, error: "Cancelled or completed lectures can't be edited." };
    }

    const parsed = lectureSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: "Please fix the highlighted fields.",
        fieldErrors: zodFieldErrors(parsed.error),
      };
    }

    if (parsed.data.classroomId !== lecture.classroomId) {
      if (lecture.status === "LIVE") {
        return { ok: false, error: "A live lecture can't be moved to another classroom." };
      }
      await assertTeacherOwnsClassroom(user.id, parsed.data.classroomId);
    }

    const updated = await db.lecture.updateMany({
      where: { id: lectureId, status: { in: ["SCHEDULED", "LIVE"] } },
      data: parsed.data,
    });
    if (updated.count === 0) {
      return { ok: false, error: "This lecture changed while you were editing. Refresh and retry." };
    }

    revalidateLectureViews(lecture.classroomId);
    if (parsed.data.classroomId !== lecture.classroomId) {
      revalidateLectureViews(parsed.data.classroomId);
    }
    revalidatePath(`/teacher/lectures/${lectureId}/edit`);
    return { ok: true, data: { id: lectureId }, message: "Lecture updated" };
  } catch (error) {
    return failure(error);
  }
}

export async function cancelLecture(lectureId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("TEACHER");
    const lecture = await loadOwnedLecture(user.id, lectureId);

    if (lecture.status === "LIVE") {
      return { ok: false, error: "This lecture is live. End it instead of cancelling." };
    }
    if (lecture.status !== "SCHEDULED") {
      return { ok: false, error: "Only scheduled lectures can be cancelled." };
    }

    const result = await db.lecture.updateMany({
      where: { id: lectureId, status: "SCHEDULED" },
      data: { status: "CANCELLED" },
    });
    if (result.count === 0) {
      return { ok: false, error: "This lecture changed. Refresh and try again." };
    }
    revalidateLectureViews(lecture.classroomId);
    return { ok: true, data: null, message: "Lecture cancelled" };
  } catch (error) {
    return failure(error);
  }
}

export async function startLecture(lectureId: string): Promise<ActionResult<{ lectureId: string }>> {
  try {
    const user = await requireRole("TEACHER");
    const lecture = await loadOwnedLecture(user.id, lectureId);

    if (lecture.status !== "SCHEDULED") {
      return { ok: false, error: "Only scheduled lectures can be started." };
    }

    const alreadyLive = await db.lecture.findFirst({
      where: { classroomId: lecture.classroomId, status: "LIVE" },
      select: { title: true },
    });
    if (alreadyLive) {
      return {
        ok: false,
        error: `"${alreadyLive.title}" is already live in this classroom. End it before starting another.`,
      };
    }

    const result = await db.lecture.updateMany({
      where: { id: lectureId, status: "SCHEDULED" },
      data: { status: "LIVE", actualStart: new Date() },
    });
    if (result.count === 0) {
      return { ok: false, error: "This lecture changed. Refresh and try again." };
    }

    revalidateLectureViews(lecture.classroomId);
    revalidatePath("/student/live");
    revalidatePath("/teacher/live");
    return { ok: true, data: { lectureId }, message: "Lecture started" };
  } catch (error) {
    return failure(error);
  }
}

export async function endLecture(lectureId: string): Promise<ActionResult<{ lectureId: string }>> {
  try {
    const user = await requireRole("TEACHER");
    const lecture = await loadOwnedLecture(user.id, lectureId);

    if (lecture.status !== "LIVE") {
      return { ok: false, error: "Only a live lecture can be ended." };
    }

    const result = await db.lecture.updateMany({
      where: { id: lectureId, status: "LIVE" },
      data: { status: "COMPLETED", actualEnd: new Date() },
    });
    if (result.count === 0) {
      return { ok: false, error: "This lecture was already ended." };
    }

    try {
      // Idempotent (guarded by Lecture.finalizedAt), so it can safely be retried later.
      await finalizeLecture(lectureId);
    } catch (finalizeError) {
      console.error("finalizeLecture failed", finalizeError);
    }

    revalidateLectureViews(lecture.classroomId);
    revalidatePath("/student/live");
    revalidatePath("/teacher/live");
    revalidatePath("/student/history");
    revalidatePath("/teacher/history");
    revalidatePath("/teacher/attendance");
    return { ok: true, data: { lectureId }, message: "Lecture ended" };
  } catch (error) {
    return failure(error);
  }
}

export async function getLectureById(lectureId: string) {
  const user = await requireUser();
  await assertLectureAccess(user, lectureId);
  const lecture = await db.lecture.findUnique({
    where: { id: lectureId },
    include: {
      classroom: { include: { teacher: { select: { id: true, name: true } } } },
    },
  });
  if (!lecture) throw new Error("NOT_FOUND");
  return lecture;
}

export async function getUpcomingLecturesForStudent(userId: string) {
  await requireSelf("STUDENT", userId);
  return db.lecture.findMany({
    where: {
      classroom: { members: { some: { studentId: userId } } },
      OR: [{ status: "LIVE" }, { status: "SCHEDULED", scheduledEnd: { gte: new Date() } }],
    },
    orderBy: { scheduledStart: "asc" },
    include: {
      classroom: { select: { id: true, name: true, teacher: { select: { name: true } } } },
    },
  });
}

export async function getLecturesForTeacher(userId: string) {
  await requireSelf("TEACHER", userId);
  return db.lecture.findMany({
    where: { classroom: { teacherId: userId } },
    orderBy: { scheduledStart: "asc" },
    include: { classroom: { select: { id: true, name: true } } },
  });
}

export async function getRecentlyAttendedLectures(userId: string, limit = 5) {
  await requireSelf("STUDENT", userId);
  const rows = await db.attendance.findMany({
    where: { studentId: userId, attended: true },
    orderBy: { lecture: { scheduledStart: "desc" } },
    take: Math.min(Math.max(limit, 1), 20),
    include: {
      lecture: {
        include: {
          classroom: { select: { id: true, name: true, teacher: { select: { name: true } } } },
        },
      },
    },
  });
  return rows.map((row) => ({
    attendanceId: row.id,
    attendancePercentage: row.attendancePercentage,
    lecture: row.lecture,
  }));
}

export async function getTeacherDashboardData(userId: string) {
  await requireSelf("TEACHER", userId);
  const ownedByTeacher = { classroom: { teacherId: userId } };
  const classroomSelect = { select: { id: true, name: true } } as const;

  const [classrooms, studentRows, upcomingCount, upcoming, completed, recentJoins] =
    await Promise.all([
      db.classroom.count({ where: { teacherId: userId } }),
      db.classroomMember.findMany({
        where: ownedByTeacher,
        distinct: ["studentId"],
        select: { studentId: true },
      }),
      db.lecture.count({ where: { ...ownedByTeacher, status: { in: ["SCHEDULED", "LIVE"] } } }),
      db.lecture.findMany({
        where: { ...ownedByTeacher, status: { in: ["SCHEDULED", "LIVE"] } },
        orderBy: { scheduledStart: "asc" },
        take: 5,
        include: { classroom: classroomSelect },
      }),
      db.lecture.findMany({
        where: { ...ownedByTeacher, status: "COMPLETED" },
        orderBy: { actualEnd: "desc" },
        take: 5,
        include: { classroom: classroomSelect },
      }),
      db.classroomMember.findMany({
        where: ownedByTeacher,
        orderBy: { joinedAt: "desc" },
        take: 5,
        select: {
          id: true,
          joinedAt: true,
          student: { select: { name: true } },
          classroom: classroomSelect,
        },
      }),
    ]);

  return {
    totals: { classrooms, students: studentRows.length, upcomingLectures: upcomingCount },
    upcoming,
    completed,
    recentJoins,
  };
}
