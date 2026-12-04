import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function SignPrivacyNote({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-xs text-muted-foreground", className)}>
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span>
        <strong className="font-medium text-foreground">Video stays on your device.</strong> Hand tracking runs in your
        browser; only the recognized text is shared with the class. Covers ASL fingerspelling and selected signs only.
      </span>
    </p>
  );
}
