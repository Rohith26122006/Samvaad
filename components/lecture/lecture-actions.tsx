"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { History, Loader2, Pencil, Play, Radio, XCircle } from "lucide-react";
import type { LectureStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/classroom/confirm-action-dialog";
import { cancelLecture, startLecture } from "@/lib/services/lectures";

export function LectureActions({
  lectureId,
  title,
  status,
}: {
  lectureId: string;
  title: string;
  status: LectureStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleStart() {
    startTransition(async () => {
      const result = await startLecture(lectureId);
      if (result.ok) {
        toast.success(result.message ?? "Lecture started");
        router.push(`/teacher/live/${lectureId}`);
      } else {
        toast.error(result.error);
      }
    });
  }

  if (status === "CANCELLED") return null;

  if (status === "COMPLETED") {
    return (
      <Button asChild variant="outline" size="sm">
        <Link href={`/teacher/history/${lectureId}`}>
          <History aria-hidden="true" /> View
        </Link>
      </Button>
    );
  }

  if (status === "LIVE") {
    return (
      <Button asChild size="sm">
        <Link href={`/teacher/live/${lectureId}`}>
          <Radio aria-hidden="true" /> Open live view
        </Link>
      </Button>
    );
  }

  return (
    <>
      <Button size="sm" onClick={handleStart} disabled={pending} aria-label={`Start ${title}`}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Play aria-hidden="true" />}
        Start
      </Button>
      <Button asChild variant="outline" size="sm">
        <Link href={`/teacher/lectures/${lectureId}/edit`} aria-label={`Edit ${title}`}>
          <Pencil aria-hidden="true" /> Edit
        </Link>
      </Button>
      <ConfirmActionDialog
        trigger={
          <Button variant="ghost" size="sm" aria-label={`Cancel ${title}`}>
            <XCircle aria-hidden="true" /> Cancel
          </Button>
        }
        title="Cancel this lecture?"
        description={`"${title}" will be marked as cancelled and students will no longer see it as upcoming. This can't be undone.`}
        confirmLabel="Cancel lecture"
        cancelLabel="Keep lecture"
        onConfirm={() => cancelLecture(lectureId)}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
