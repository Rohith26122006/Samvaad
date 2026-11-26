"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { joinClassroomByCode } from "@/lib/services/classrooms";
import type { ActionResult } from "@/lib/validations/action";

type JoinState = ActionResult<{ classroomId: string; name: string }> | null;

export function JoinCodeForm({ idPrefix, autoFocus }: { idPrefix: string; autoFocus?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");

  const [state, formAction, pending] = useActionState<JoinState, FormData>(
    async (_previous, formData) => joinClassroomByCode({ code: String(formData.get("code") ?? "") }),
    null
  );

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message ?? "Joined classroom");
      setCode("");
      router.push(`/student/classrooms/${state.data.classroomId}`);
    } else {
      toast.error(state.error);
    }
  }, [state, router]);

  const inputId = `${idPrefix}-code`;
  const errorId = `${idPrefix}-code-error`;
  const errorText =
    state && !state.ok ? (state.fieldErrors?.code?.[0] ?? state.error) : undefined;

  return (
    <form action={formAction} className="space-y-2" noValidate>
      <Label htmlFor={inputId}>Join code</Label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          placeholder="ABC123"
          maxLength={6}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus={autoFocus}
          required
          className="font-mono uppercase tracking-[0.3em]"
          aria-invalid={Boolean(errorText)}
          aria-describedby={errorText ? errorId : undefined}
        />
        <Button type="submit" disabled={pending || code.length !== 6}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Join
        </Button>
      </div>
      {errorText && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {errorText}
        </p>
      )}
    </form>
  );
}
