"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/classroom/field-error";
import { toLocalInputValue } from "@/components/lecture/lecture-utils";
import { createLecture, updateLecture } from "@/lib/services/lectures";
import type { ActionResult } from "@/lib/validations/action";

type FormState = ActionResult<{ id: string }> | null;

type Props = {
  mode: "create" | "edit";
  classrooms: { id: string; name: string }[];
  defaultClassroomId?: string;
  lecture?: {
    id: string;
    title: string;
    description: string | null;
    classroomId: string;
    scheduledStart: Date | string;
    scheduledEnd: Date | string;
    status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
  };
};

function safeIso(local: string): string {
  const d = new Date(local);
  return local && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
}

export function LectureForm({ mode, classrooms, defaultClassroomId, lecture }: Props) {
  const router = useRouter();
  const [classroomId, setClassroomId] = useState(
    lecture?.classroomId ?? defaultClassroomId ?? classrooms[0]?.id ?? ""
  );
  const [title, setTitle] = useState(lecture?.title ?? "");
  const [description, setDescription] = useState(lecture?.description ?? "");
  const [startLocal, setStartLocal] = useState("");
  const [endLocal, setEndLocal] = useState("");
  const [timeZone, setTimeZone] = useState("");

  const initialStart = lecture ? new Date(lecture.scheduledStart).toISOString() : null;
  const initialEnd = lecture ? new Date(lecture.scheduledEnd).toISOString() : null;

  // Local-time defaults are computed on the client so they use the teacher's own timezone.
  useEffect(() => {
    setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (initialStart && initialEnd) {
      setStartLocal(toLocalInputValue(initialStart));
      setEndLocal(toLocalInputValue(initialEnd));
      return;
    }
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    setStartLocal(toLocalInputValue(start));
    setEndLocal(toLocalInputValue(new Date(start.getTime() + 60 * 60 * 1000)));
  }, [initialStart, initialEnd]);

  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => {
      const input = {
        classroomId: String(formData.get("classroomId") ?? ""),
        title: String(formData.get("title") ?? ""),
        description: String(formData.get("description") ?? ""),
        scheduledStart: String(formData.get("scheduledStart") ?? ""),
        scheduledEnd: String(formData.get("scheduledEnd") ?? ""),
      };
      return mode === "edit" && lecture
        ? updateLecture(lecture.id, input)
        : createLecture(input);
    },
    null
  );

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? "Saved");
      router.push("/teacher/lectures");
    } else {
      toast.error(state.error);
    }
  }, [state, router]);

  function handleStartChange(value: string) {
    // Keep the lecture duration when the start time moves.
    if (value && startLocal && endLocal) {
      const duration = new Date(endLocal).getTime() - new Date(startLocal).getTime();
      const nextStart = new Date(value).getTime();
      if (duration > 0 && !Number.isNaN(nextStart)) {
        setEndLocal(toLocalInputValue(new Date(nextStart + duration)));
      }
    }
    setStartLocal(value);
  }

  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const isLive = lecture?.status === "LIVE";

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <div className="space-y-2">
        <Label htmlFor="classroomId">Classroom</Label>
        <select
          id="classroomId"
          name="classroomId"
          value={classroomId}
          onChange={(e) => setClassroomId(e.target.value)}
          disabled={isLive}
          required
          aria-invalid={Boolean(errors?.classroomId)}
          aria-describedby={errors?.classroomId ? "classroomId-error" : undefined}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
        >
          {classrooms.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {isLive && <input type="hidden" name="classroomId" value={classroomId} />}
        <FieldError id="classroomId-error" messages={errors?.classroomId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input
          id="title"
          name="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Chapter 4: Photosynthesis"
          maxLength={120}
          required
          aria-invalid={Boolean(errors?.title)}
          aria-describedby={errors?.title ? "title-error" : undefined}
        />
        <FieldError id="title-error" messages={errors?.title} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description (optional)</Label>
        <Textarea
          id="description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="What will this lecture cover?"
          aria-invalid={Boolean(errors?.description)}
          aria-describedby={errors?.description ? "description-error" : undefined}
        />
        <FieldError id="description-error" messages={errors?.description} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start">Starts</Label>
          <Input
            id="start"
            type="datetime-local"
            value={startLocal}
            onChange={(e) => handleStartChange(e.target.value)}
            required
            aria-invalid={Boolean(errors?.scheduledStart)}
            aria-describedby={errors?.scheduledStart ? "start-error" : undefined}
          />
          <input type="hidden" name="scheduledStart" value={safeIso(startLocal)} />
          <FieldError id="start-error" messages={errors?.scheduledStart} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="end">Ends</Label>
          <Input
            id="end"
            type="datetime-local"
            value={endLocal}
            onChange={(e) => setEndLocal(e.target.value)}
            required
            aria-invalid={Boolean(errors?.scheduledEnd)}
            aria-describedby={errors?.scheduledEnd ? "end-error" : undefined}
          />
          <input type="hidden" name="scheduledEnd" value={safeIso(endLocal)} />
          <FieldError id="end-error" messages={errors?.scheduledEnd} />
        </div>
      </div>
      {timeZone && (
        <p className="text-xs text-muted-foreground">Times are in your local timezone ({timeZone}).</p>
      )}

      <div className="flex flex-wrap justify-end gap-3">
        <Button asChild variant="outline">
          <Link href="/teacher/lectures">Back</Link>
        </Button>
        <Button type="submit" disabled={pending || !classroomId}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {mode === "edit" ? "Save changes" : "Schedule lecture"}
        </Button>
      </div>
    </form>
  );
}
