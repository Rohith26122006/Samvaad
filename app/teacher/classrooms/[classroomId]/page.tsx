import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX2, Plus } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getClassroomDetail } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClassroomForm } from "@/components/classroom/classroom-form";
import { JoinCodeDisplay } from "@/components/classroom/join-code-display";
import { EnrolledStudents } from "@/components/classroom/enrolled-students";
import { SectionHeading } from "@/components/classroom/section-heading";
import { LectureRow } from "@/components/lecture/lecture-row";
import { LectureActions } from "@/components/lecture/lecture-actions";

export default async function TeacherClassroomDetailPage({
  params,
}: {
  params: Promise<{ classroomId: string }>;
}) {
  await requireRole("TEACHER");
  const { classroomId } = await params;

  let detail: Awaited<ReturnType<typeof getClassroomDetail>>;
  try {
    detail = await getClassroomDetail(classroomId);
  } catch (error) {
    if (error instanceof Error && (error.message === "FORBIDDEN" || error.message === "NOT_FOUND")) {
      notFound();
    }
    throw error;
  }

  const { classroom, members } = detail;
  const lectures = classroom.lectures.map((lecture) => ({
    ...lecture,
    classroom: { id: classroom.id, name: classroom.name },
  }));
  const ordered = [
    ...lectures.filter((l) => l.status === "LIVE" || l.status === "SCHEDULED"),
    ...lectures.filter((l) => l.status === "COMPLETED" || l.status === "CANCELLED").reverse(),
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={classroom.name}
        description={classroom.description ?? "No description yet."}
        actions={
          <Button asChild>
            <Link href={`/teacher/lectures/new?classroomId=${classroom.id}`}>
              <Plus aria-hidden="true" /> Schedule lecture
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Classroom details</CardTitle>
            <CardDescription>Update the name or description students see.</CardDescription>
          </CardHeader>
          <CardContent>
            <ClassroomForm
              mode="edit"
              classroom={{
                id: classroom.id,
                name: classroom.name,
                description: classroom.description,
              }}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Join code</CardTitle>
            <CardDescription>Share this code so students can join.</CardDescription>
          </CardHeader>
          <CardContent>
            <JoinCodeDisplay code={classroom.joinCode} />
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="lectures-heading">
        <SectionHeading id="lectures-heading" title="Lectures" />
        {ordered.length === 0 ? (
          <EmptyState
            icon={CalendarX2}
            title="No lectures scheduled"
            description="Schedule a lecture for this classroom."
          />
        ) : (
          <div className="space-y-3">
            {ordered.map((lecture, i) => (
              <LectureRow
                key={lecture.id}
                lecture={lecture}
                index={i}
                actions={
                  <LectureActions
                    lectureId={lecture.id}
                    title={lecture.title}
                    status={lecture.status}
                  />
                }
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="students-heading">
        <SectionHeading id="students-heading" title={`Enrolled students (${members.length})`} />
        <EnrolledStudents classroomId={classroom.id} members={members} />
      </section>
    </div>
  );
}
