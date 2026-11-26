import { Hand, Lock } from "lucide-react";

/**
 * Non-functional by design. Shows a future feature slot; produces NO predictions and has no
 * interactive controls. See docs/SIGN_RECOGNITION_INTEGRATION.md.
 */
export function SignRecognitionPlaceholder() {
  return (
    <section
      aria-label="Sign Recognition, coming soon"
      className="rounded-2xl border border-dashed border-violet-400/30 bg-violet-500/5 p-5"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
          <Hand className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">Sign Recognition – Coming Soon</h3>
          <p className="inline-flex items-center gap-1 text-xs text-violet-300">
            <Lock className="size-3" aria-hidden="true" /> Not available yet
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm text-zinc-400">
        A future update will let sign-language recognition appear alongside speech captions. Nothing is detected or
        shown here today.
      </p>
    </section>
  );
}
