import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTeacherClassrooms } from "@/lib/services/classrooms";
import { getLectureById } from "@/lib/services/lectures";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LectureForm } from "@/components/lecture/lecture-form";

export default async function EditLecturePage({
  params,
}: {
  params: Promise<{ lectureId: string }>;
}) {
  const user = await requireRole("TEACHER");
  const { lectureId } = await params;

  let lecture: Awaited<ReturnType<typeof getLectureById>>;
  try {
    lecture = await getLectureById(lectureId);
  } catch (error) {
    if (error instanceof Error && (error.message === "FORBIDDEN" || error.message === "NOT_FOUND")) {
      notFound();
    }
    throw error;
  }

  if (lecture.status === "CANCELLED" || lecture.status === "COMPLETED") {
    return (
      <div className="space-y-6">
        <PageHeader title="Edit lecture" />
        <EmptyState
          icon={Ban}
          title="This lecture can't be edited"
          description={`Lectures that are ${lecture.status.toLowerCase()} are read-only.`}
          action={
            <Button asChild variant="outline">
              <Link href="/teacher/lectures">Back to schedule</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const classrooms = await getTeacherClassrooms(user.id);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Edit lecture" description={lecture.title} />
      <Card>
        <CardContent className="pt-6">
          <LectureForm
            mode="edit"
            classrooms={classrooms.map((c) => ({ id: c.id, name: c.name }))}
            lecture={{
              id: lecture.id,
              title: lecture.title,
              description: lecture.description,
              classroomId: lecture.classroomId,
              scheduledStart: lecture.scheduledStart,
              scheduledEnd: lecture.scheduledEnd,
              status: lecture.status,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
