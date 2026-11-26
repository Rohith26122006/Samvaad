"use client";

import { useEffect, useState } from "react";

/** Renders a time in the viewer's own timezone (avoids server-timezone/hydration issues). */
export function LocalTime({ iso, withDate = false }: { iso: string; withDate?: boolean }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const d = new Date(iso);
    setText(
      withDate
        ? d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
        : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    );
  }, [iso, withDate]);
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
