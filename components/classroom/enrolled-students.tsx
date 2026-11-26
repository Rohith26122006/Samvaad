import { Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { LocalTime } from "@/components/lecture/local-time";
import { getInitials } from "@/components/classroom/classroom-utils";
import { RemoveStudentButton } from "@/components/classroom/remove-student-button";

type Member = {
  id: string;
  joinedAt: Date;
  student: { id: string; name: string; email: string; profileImage: string | null };
};

export function EnrolledStudents({
  classroomId,
  members,
}: {
  classroomId: string;
  members: Member[];
}) {
  if (members.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No students yet"
        description="Share the join code above and students will appear here as they join."
      />
    );
  }

  return (
    <ul className="divide-y rounded-xl border bg-card">
      {members.map((member) => (
        <li key={member.id} className="flex items-center gap-3 p-3">
          <Avatar className="size-9">
            <AvatarImage src={member.student.profileImage ?? undefined} alt="" />
            <AvatarFallback>{getInitials(member.student.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{member.student.name}</p>
            <p className="truncate text-xs text-muted-foreground">{member.student.email}</p>
          </div>
          <p className="hidden text-xs text-muted-foreground sm:block">
            Joined <LocalTime value={member.joinedAt} variant="date" />
          </p>
          <RemoveStudentButton
            classroomId={classroomId}
            studentId={member.student.id}
            studentName={member.student.name}
          />
        </li>
      ))}
    </ul>
  );
}
