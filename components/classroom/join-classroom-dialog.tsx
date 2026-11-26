"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { JoinCodeForm } from "@/components/classroom/join-code-form";

export function JoinClassroomDialog({ label = "Join classroom" }: { label?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join a classroom</DialogTitle>
          <DialogDescription>
            Enter the 6-character code your teacher shared with you.
          </DialogDescription>
        </DialogHeader>
        <JoinCodeForm idPrefix="dialog" autoFocus />
      </DialogContent>
    </Dialog>
  );
}
