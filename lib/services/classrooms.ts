"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, requireUser } from "@/lib/auth";
import { assertStudentInClassroom, assertTeacherOwnsClassroom } from "@/lib/authz";
import { classroomSchema, joinCodeSchema } from "@/lib/validations/classroom";
import { failure, zodFieldErrors, type ActionResult } from "@/lib/validations/action";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1
const MAX_CODE_ATTEMPTS = 8;

function generateJoinCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Read helpers are exported from a "use server" file, so they must never trust a caller-supplied id. */
async function requireSelf(role: "STUDENT" | "TEACHER", userId: string) {
  const user = await requireRole(role);
  if (user.id !== userId) throw new Error("FORBIDDEN");
  return user;
}

function revalidateClassroomViews(classroomId?: string) {
  revalidatePath("/teacher/classrooms");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/teacher/students");
  revalidatePath("/student/classrooms");
  revalidatePath("/student/dashboard");
  revalidatePath("/student/lectures");
  if (classroomId) revalidatePath(`/teacher/classrooms/${classroomId}`);
}

export async function createClassroom(input: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireRole("TEACHER");
    const parsed = classroomSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: "Please fix the highlighted fields.",
        fieldErrors: zodFieldErrors(parsed.error),
      };
    }

    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      try {
        const classroom = await db.classroom.create({
          data: { ...parsed.data, joinCode: generateJoinCode(), teacherId: user.id },
          select: { id: true },
        });
        revalidateClassroomViews();
        return { ok: true, data: { id: classroom.id }, message: "Classroom created" };
      } catch (error) {
        if (isUniqueViolation(error)) continue; // join code collision: retry
        throw error;
      }
    }
    return { ok: false, error: "Could not generate a unique join code. Please try again." };
  } catch (error) {
    return failure(error);
  }
}

export async function updateClassroom(
  classroomId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireRole("TEACHER");
    await assertTeacherOwnsClassroom(user.id, classroomId);
    const parsed = classroomSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: "Please fix the highlighted fields.",
        fieldErrors: zodFieldErrors(parsed.error),
      };
    }
    await db.classroom.update({ where: { id: classroomId }, data: parsed.data });
    revalidateClassroomViews(classroomId);
    return { ok: true, data: { id: classroomId }, message: "Classroom updated" };
  } catch (error) {
    return failure(error);
  }
}

export async function getTeacherClassrooms(userId: string) {
  await requireSelf("TEACHER", userId);
  return db.classroom.findMany({
    where: { teacherId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { members: true, lectures: { where: { status: "SCHEDULED" } } },
      },
    },
  });
}

export async function getStudentClassrooms(userId: string) {
  await requireSelf("STUDENT", userId);
  const memberships = await db.classroomMember.findMany({
    where: { studentId: userId },
    orderBy: { joinedAt: "desc" },
    include: {
      classroom: {
        include: {
          teacher: { select: { id: true, name: true, profileImage: true } },
          _count: { select: { lectures: { where: { status: "SCHEDULED" } } } },
        },
      },
    },
  });
  return memberships.map((m) => ({ ...m.classroom, joinedAt: m.joinedAt }));
}

export async function getClassroomDetail(classroomId: string) {
  const user = await requireUser();
  if (user.role === "TEACHER") {
    await assertTeacherOwnsClassroom(user.id, classroomId);
  } else {
    await assertStudentInClassroom(user.id, classroomId);
  }

  const classroom = await db.classroom.findUnique({
    where: { id: classroomId },
    include: {
      teacher: { select: { id: true, name: true, profileImage: true } },
      lectures: { orderBy: { scheduledStart: "asc" } },
    },
  });
  if (!classroom) throw new Error("NOT_FOUND");

  // Only the owning teacher sees the roster (names + emails).
  const members =
    user.role === "TEACHER"
      ? await db.classroomMember.findMany({
          where: { classroomId },
          orderBy: { joinedAt: "desc" },
          select: {
            id: true,
            joinedAt: true,
            student: { select: { id: true, name: true, email: true, profileImage: true } },
          },
        })
      : [];
  const studentCount = await db.classroomMember.count({ where: { classroomId } });

  return { classroom, members, studentCount, viewerRole: user.role };
}

export async function joinClassroomByCode(
  input: unknown
): Promise<ActionResult<{ classroomId: string; name: string }>> {
  try {
    const user = await requireRole("STUDENT");
    const parsed = joinCodeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Enter a valid join code",
        fieldErrors: zodFieldErrors(parsed.error),
      };
    }

    const classroom = await db.classroom.findUnique({
      where: { joinCode: parsed.data.code },
      select: { id: true, name: true },
    });
    if (!classroom) {
      return {
        ok: false,
        error: "We couldn't find a classroom with that code. Check it and try again.",
        fieldErrors: { code: ["No classroom matches this code"] },
      };
    }

    const existing = await db.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId: classroom.id, studentId: user.id } },
      select: { id: true },
    });
    if (existing) {
      return {
        ok: false,
        error: `You're already in ${classroom.name}.`,
        fieldErrors: { code: ["You're already a member of this classroom"] },
      };
    }

    try {
      await db.classroomMember.create({
        data: { classroomId: classroom.id, studentId: user.id },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { ok: false, error: `You're already in ${classroom.name}.` };
      }
      throw error;
    }

    revalidateClassroomViews(classroom.id);
    return {
      ok: true,
      data: { classroomId: classroom.id, name: classroom.name },
      message: `Joined ${classroom.name}`,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function leaveClassroom(classroomId: string): Promise<ActionResult> {
  try {
    const user = await requireRole("STUDENT");
    await assertStudentInClassroom(user.id, classroomId);
    await db.classroomMember.deleteMany({
      where: { classroomId, studentId: user.id },
    });
    revalidateClassroomViews(classroomId);
    return { ok: true, data: null, message: "You left the classroom" };
  } catch (error) {
    return failure(error);
  }
}

export async function removeStudent(
  classroomId: string,
  studentId: string
): Promise<ActionResult> {
  try {
    const user = await requireRole("TEACHER");
    await assertTeacherOwnsClassroom(user.id, classroomId);
    const result = await db.classroomMember.deleteMany({ where: { classroomId, studentId } });
    if (result.count === 0) return { ok: false, error: "That student is not in this classroom." };
    revalidateClassroomViews(classroomId);
    return { ok: true, data: null, message: "Student removed" };
  } catch (error) {
    return failure(error);
  }
}

type TeacherStudent = {
  id: string;
  name: string;
  email: string;
  profileImage: string | null;
  classrooms: { id: string; name: string; joinedAt: Date }[];
};

export async function getTeacherStudents(userId: string): Promise<TeacherStudent[]> {
  await requireSelf("TEACHER", userId);
  const rows = await db.classroomMember.findMany({
    where: { classroom: { teacherId: userId } },
    orderBy: { joinedAt: "desc" },
    select: {
      joinedAt: true,
      classroom: { select: { id: true, name: true } },
      student: { select: { id: true, name: true, email: true, profileImage: true } },
    },
  });

  const byStudent = new Map<string, TeacherStudent>();
  for (const row of rows) {
    const entry = { id: row.classroom.id, name: row.classroom.name, joinedAt: row.joinedAt };
    const existing = byStudent.get(row.student.id);
    if (existing) existing.classrooms.push(entry);
    else byStudent.set(row.student.id, { ...row.student, classrooms: [entry] });
  }
  return Array.from(byStudent.values()).sort((a, b) => a.name.localeCompare(b.name));
}
