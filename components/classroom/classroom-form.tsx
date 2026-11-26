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
import { createClassroom, updateClassroom } from "@/lib/services/classrooms";
import type { ActionResult } from "@/lib/validations/action";

type FormState = ActionResult<{ id: string }> | null;

type Props = {
  mode: "create" | "edit";
  classroom?: { id: string; name: string; description: string | null };
};

export function ClassroomForm({ mode, classroom }: Props) {
  const router = useRouter();
  const [name, setName] = useState(classroom?.name ?? "");
  const [description, setDescription] = useState(classroom?.description ?? "");

  const [state, formAction, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => {
      const input = {
        name: String(formData.get("name") ?? ""),
        description: String(formData.get("description") ?? ""),
      };
      return mode === "edit" && classroom
        ? updateClassroom(classroom.id, input)
        : createClassroom(input);
    },
    null
  );

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? "Saved");
      if (mode === "create") router.push(`/teacher/classrooms/${state.data.id}`);
      else router.refresh();
    } else {
      toast.error(state.error);
    }
  }, [state, mode, router]);

  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <div className="space-y-2">
        <Label htmlFor="classroom-name">Classroom name</Label>
        <Input
          id="classroom-name"
          name="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Biology 101"
          maxLength={80}
          required
          aria-invalid={Boolean(errors?.name)}
          aria-describedby={errors?.name ? "classroom-name-error" : undefined}
        />
        <FieldError id="classroom-name-error" messages={errors?.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="classroom-description">Description (optional)</Label>
        <Textarea
          id="classroom-description"
          name="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          maxLength={500}
          placeholder="What is this classroom about?"
          aria-invalid={Boolean(errors?.description)}
          aria-describedby={errors?.description ? "classroom-description-error" : undefined}
        />
        <FieldError id="classroom-description-error" messages={errors?.description} />
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {mode === "create" && (
          <Button asChild variant="outline">
            <Link href="/teacher/classrooms">Cancel</Link>
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {mode === "create" ? "Create classroom" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
