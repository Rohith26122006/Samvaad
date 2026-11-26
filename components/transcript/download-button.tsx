"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DownloadButton({ lectureId, disabled }: { lectureId: string; disabled?: boolean }) {
  if (disabled) {
    return (
      <Button variant="outline" disabled aria-label="Download transcript (no transcript available)">
        <Download className="h-4 w-4" aria-hidden="true" />
        Download TXT
      </Button>
    );
  }
  return (
    <Button asChild variant="outline">
      <a href={`/api/lectures/${lectureId}/transcript/download`} download aria-label="Download transcript as TXT">
        <Download className="h-4 w-4" aria-hidden="true" />
        Download TXT
      </a>
    </Button>
  );
}
