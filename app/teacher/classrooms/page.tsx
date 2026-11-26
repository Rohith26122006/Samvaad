import Link from "next/link";
import { Plus, School } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTeacherClassrooms } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { ClassroomCard } from "@/components/classroom/classroom-card";

export default async function TeacherClassroomsPage() {
  const user = await requireRole("TEACHER");
  const classrooms = await getTeacherClassrooms(user.id);

  const newButton = (
    <Button asChild>
      <Link href="/teacher/classrooms/new">
        <Plus aria-hidden="true" /> New classroom
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classrooms"
        description="Create classrooms and share join codes with your students."
        actions={newButton}
      />
      {classrooms.length === 0 ? (
        <EmptyState
          icon={School}
          title="No classrooms yet"
          description="Create your first classroom to get a join code for your students."
          action={newButton}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classrooms.map((classroom, i) => (
            <ClassroomCard
              key={classroom.id}
              index={i}
              href={`/teacher/classrooms/${classroom.id}`}
              name={classroom.name}
              description={classroom.description}
              studentCount={classroom._count.members}
              upcomingCount={classroom._count.lectures}
              joinCode={classroom.joinCode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
