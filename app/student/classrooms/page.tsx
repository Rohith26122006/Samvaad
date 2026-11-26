import { School } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getStudentClassrooms } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ClassroomCard } from "@/components/classroom/classroom-card";
import { JoinClassroomDialog } from "@/components/classroom/join-classroom-dialog";

export default async function StudentClassroomsPage() {
  const user = await requireRole("STUDENT");
  const classrooms = await getStudentClassrooms(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My classrooms"
        description="Classrooms you've joined."
        actions={<JoinClassroomDialog />}
      />
      {classrooms.length === 0 ? (
        <EmptyState
          icon={School}
          title="You haven't joined a classroom yet"
          description="Ask your teacher for a 6-character join code to get started."
          action={<JoinClassroomDialog label="Join with a code" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classrooms.map((classroom, i) => (
            <ClassroomCard
              key={classroom.id}
              index={i}
              href={`/student/classrooms/${classroom.id}`}
              name={classroom.name}
              description={classroom.description}
              teacherName={classroom.teacher.name}
              upcomingCount={classroom._count.lectures}
            />
          ))}
        </div>
      )}
    </div>
  );
}
