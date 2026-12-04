import { cn } from "@/lib/utils";
import type { CaptionSource } from "@/lib/realtime/types";
import { SignCaptionMeta } from "@/components/sign/SignCaptionMeta";

export interface DisplayCaption {
  id: string;
  text: string;
  source: CaptionSource;
  offsetMs: number;
  author?: string;
}

function formatOffset(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

interface CaptionLineProps {
  caption: DisplayCaption;
  /** Interim (not yet final) text: styled differently and hidden from screen readers */
  interim?: boolean;
  highContrast?: boolean;
  showTimestamp?: boolean;
}

/**
 * Renders one caption by `source`.
 *  - SPEECH: plain text line.
 *  - SIGN: distinct style slot (violet rail + label) reserved for the future sign-recognition provider.
 */
export function CaptionLine({
  caption,
  interim = false,
  highContrast = false,
  showTimestamp = false,
}: CaptionLineProps) {
  const isSign = caption.source === "SIGN";

  return (
    <div
      data-source={caption.source}
      data-interim={interim ? "true" : undefined}
      aria-hidden={interim ? true : undefined}
      className={cn(
        "rounded-lg border-l-4 py-1 pl-4 pr-2",
        interim
          ? cn("border-dashed italic", highContrast ? "border-white/60 text-white/80" : "border-sky-400/40 text-zinc-300")
          : isSign
            ? highContrast
              ? "border-fuchsia-300 text-fuchsia-200"
              : "border-violet-400 bg-violet-500/10 text-violet-100"
            : highContrast
              ? "border-yellow-300 text-yellow-200"
              : "border-transparent text-zinc-50",
      )}
    >
      {(isSign || showTimestamp) && !interim && (
        <div className="mb-0.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide opacity-80">
          {isSign && <SignCaptionMeta author={caption.author} className="text-xs normal-case tracking-normal" />}
          {showTimestamp && <span className="tabular-nums">{formatOffset(caption.offsetMs)}</span>}
        </div>
      )}
      <p className={cn("whitespace-pre-wrap break-words", !interim && isSign && "text-caption-sign")}>
        {caption.text}
        {interim && <span className="ml-1 animate-pulse" aria-hidden="true">…</span>}
      </p>
    </div>
  );
}
