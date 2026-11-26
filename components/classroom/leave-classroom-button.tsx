"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/classroom/confirm-action-dialog";
import { leaveClassroom } from "@/lib/services/classrooms";

export function LeaveClassroomButton({
  classroomId,
  classroomName,
}: {
  classroomId: string;
  classroomName: string;
}) {
  const router = useRouter();
  return (
    <ConfirmActionDialog
      trigger={
        <Button variant="outline">
          <LogOut aria-hidden="true" /> Leave classroom
        </Button>
      }
      title={`Leave ${classroomName}?`}
      description="You'll stop seeing this classroom's lectures. You can rejoin later with the join code."
      confirmLabel="Leave classroom"
      cancelLabel="Stay"
      onConfirm={() => leaveClassroom(classroomId)}
      onSuccess={() => router.push("/student/classrooms")}
    />
  );
}
