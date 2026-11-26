"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "classroom-assistant:caption-preferences:v1";

export const CAPTION_FONT_MIN = 20;
export const CAPTION_FONT_MAX = 72;
export const CAPTION_SPACING_MIN = 1.2;
export const CAPTION_SPACING_MAX = 2.4;

export interface CaptionPreferences {
  fontSize: number; // px
  lineSpacing: number; // unitless line-height
  highContrast: boolean;
}

/** Safe defaults used for SSR and first client render (avoids hydration mismatch). */
export const DEFAULT_CAPTION_PREFERENCES: CaptionPreferences = {
  fontSize: 36,
  lineSpacing: 1.6,
  highContrast: false,
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function sanitize(raw: unknown): CaptionPreferences {
  const d = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    fontSize:
      typeof d.fontSize === "number" && Number.isFinite(d.fontSize)
        ? clamp(Math.round(d.fontSize), CAPTION_FONT_MIN, CAPTION_FONT_MAX)
        : DEFAULT_CAPTION_PREFERENCES.fontSize,
    lineSpacing:
      typeof d.lineSpacing === "number" && Number.isFinite(d.lineSpacing)
        ? clamp(Math.round(d.lineSpacing * 10) / 10, CAPTION_SPACING_MIN, CAPTION_SPACING_MAX)
        : DEFAULT_CAPTION_PREFERENCES.lineSpacing,
    highContrast: d.highContrast === true,
  };
}

export function useCaptionPreferences() {
  const [preferences, setPreferences] = useState<CaptionPreferences>(DEFAULT_CAPTION_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setPreferences(sanitize(JSON.parse(raw)));
    } catch {
      /* storage blocked or corrupt: keep defaults */
    }
    setHydrated(true);
  }, []);

  // Persist after hydration whenever preferences change (keeps the state updater pure).
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      /* ignore quota/private mode */
    }
  }, [preferences, hydrated]);

  const update = useCallback((patch: Partial<CaptionPreferences>) => {
    setPreferences((prev) => sanitize({ ...prev, ...patch }));
  }, []);

  const reset = useCallback(() => update(DEFAULT_CAPTION_PREFERENCES), [update]);

  return {
    preferences,
    hydrated,
    setFontSize: (fontSize: number) => update({ fontSize }),
    setLineSpacing: (lineSpacing: number) => update({ lineSpacing }),
    setHighContrast: (highContrast: boolean) => update({ highContrast }),
    reset,
  };
}
