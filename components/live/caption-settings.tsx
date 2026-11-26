"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CAPTION_FONT_MAX,
  CAPTION_FONT_MIN,
  CAPTION_SPACING_MAX,
  CAPTION_SPACING_MIN,
} from "@/hooks/use-caption-preferences";

interface CaptionSettingsProps {
  open: boolean;
  onClose: () => void;
  fontSize: number;
  lineSpacing: number;
  highContrast: boolean;
  onFontSizeChange: (value: number) => void;
  onLineSpacingChange: (value: number) => void;
  onHighContrastChange: (value: boolean) => void;
  onReset: () => void;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** Slide-over drawer with caption readability settings. Esc closes; focus is trapped while open. */
export function CaptionSettings({
  open,
  onClose,
  fontSize,
  lineSpacing,
  highContrast,
  onFontSizeChange,
  onLineSpacingChange,
  onHighContrastChange,
  onReset,
}: CaptionSettingsProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Keep the latest onClose in a ref so the effect below depends ONLY on `open`.
  // (Otherwise every parent re-render, e.g. each incoming caption, would re-run the effect
  // and steal focus back to the close button while the user drags a slider.)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!nodes || nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Caption settings"
            className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col gap-6 overflow-y-auto border-l border-white/10 bg-zinc-950 p-6 text-zinc-100 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.2 }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Caption settings</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close caption settings"
                className="rounded-lg p-2 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="caption-font-size" className="flex justify-between text-sm font-medium">
                <span>Font size</span>
                <span className="tabular-nums text-zinc-400">{fontSize}px</span>
              </label>
              <input
                id="caption-font-size"
                type="range"
                min={CAPTION_FONT_MIN}
                max={CAPTION_FONT_MAX}
                step={2}
                value={fontSize}
                onChange={(e) => onFontSizeChange(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="caption-line-spacing" className="flex justify-between text-sm font-medium">
                <span>Line spacing</span>
                <span className="tabular-nums text-zinc-400">{lineSpacing.toFixed(1)}</span>
              </label>
              <input
                id="caption-line-spacing"
                type="range"
                min={CAPTION_SPACING_MIN}
                max={CAPTION_SPACING_MAX}
                step={0.1}
                value={lineSpacing}
                onChange={(e) => onLineSpacingChange(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <label htmlFor="caption-contrast" className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium">
              <span>
                High contrast
                <span className="block text-xs font-normal text-zinc-400">Black background, bright yellow text</span>
              </span>
              <input
                id="caption-contrast"
                type="checkbox"
                role="switch"
                checked={highContrast}
                onChange={(e) => onHighContrastChange(e.target.checked)}
                className="size-5 accent-yellow-300"
              />
            </label>

            <div
              className={cn(
                "rounded-xl border p-4",
                highContrast ? "border-white bg-black text-yellow-200" : "border-white/10 bg-zinc-900 text-zinc-50",
              )}
              style={{ fontSize: `${Math.min(fontSize, 40)}px`, lineHeight: lineSpacing }}
              aria-label="Preview"
            >
              Preview: the quick brown fox jumps over the lazy dog.
            </div>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm font-medium hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <RotateCcw className="size-4" aria-hidden="true" /> Reset to defaults
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
