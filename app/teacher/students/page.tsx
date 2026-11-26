import Link from "next/link";
import { Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getTeacherStudents } from "@/lib/services/classrooms";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { StudentsSearch } from "@/components/classroom/students-search";

export default async function TeacherStudentsPage() {
  const user = await requireRole("TEACHER");
  const students = await getTeacherStudents(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Everyone enrolled across your classrooms."
      />
      {students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students yet"
          description="Share a classroom's join code and your students will appear here."
          action={
            <Button asChild variant="outline">
              <Link href="/teacher/classrooms">Go to classrooms</Link>
            </Button>
          }
        />
      ) : (
        <StudentsSearch students={students} />
      )}
    </div>
  );
}
