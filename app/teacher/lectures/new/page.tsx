import Link from "next/link";
import { School } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTeacherClassrooms } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LectureForm } from "@/components/lecture/lecture-form";

export default async function NewLecturePage({
  searchParams,
}: {
  searchParams: Promise<{ classroomId?: string }>;
}) {
  const user = await requireRole("TEACHER");
  const { classroomId } = await searchParams;
  const classrooms = await getTeacherClassrooms(user.id);

  if (classrooms.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Schedule lecture" />
        <EmptyState
          icon={School}
          title="Create a classroom first"
          description="Lectures belong to a classroom. Create one before scheduling."
          action={
            <Button asChild>
              <Link href="/teacher/classrooms/new">New classroom</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const defaultClassroomId =
    classrooms.find((c) => c.id === classroomId)?.id ?? classrooms[0]?.id;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Schedule lecture" description="Pick a classroom and a time slot." />
      <Card>
        <CardContent className="pt-6">
          <LectureForm
            mode="create"
            classrooms={classrooms.map((c) => ({ id: c.id, name: c.name }))}
            defaultClassroomId={defaultClassroomId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
