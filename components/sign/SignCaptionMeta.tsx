import { Hand } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Small "Sign" tag + author label for SIGN captions. Drop it into the existing CaptionLine:
 *   {caption.source === "SIGN" && <SignCaptionMeta author={caption.author} />}
 * Uses the --caption-sign token from globals.css; text contrast stays high.
 */
export function SignCaptionMeta({ author, className }: { author?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium text-caption-sign", className)}>
      <Hand className="size-4" aria-hidden />
      <span>Sign</span>
      {author ? <span className="text-caption-muted">· {author}</span> : null}
    </span>
  );
}
