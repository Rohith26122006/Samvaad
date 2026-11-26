"use client";

import { useRouter } from "next/navigation";
import { UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/classroom/confirm-action-dialog";
import { removeStudent } from "@/lib/services/classrooms";

export function RemoveStudentButton({
  classroomId,
  studentId,
  studentName,
}: {
  classroomId: string;
  studentId: string;
  studentName: string;
}) {
  const router = useRouter();
  return (
    <ConfirmActionDialog
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Remove ${studentName} from classroom`}>
          <UserMinus aria-hidden="true" />
        </Button>
      }
      title={`Remove ${studentName}?`}
      description="They will lose access to this classroom's lectures. They can rejoin with the join code."
      confirmLabel="Remove student"
      onConfirm={() => removeStudent(classroomId, studentId)}
      onSuccess={() => router.refresh()}
    />
  );
}
