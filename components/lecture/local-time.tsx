"use client";

import { useEffect, useState } from "react";

type Variant = "date" | "time" | "datetime";

const FORMATS: Record<Variant, Intl.DateTimeFormatOptions> = {
  date: { weekday: "short", day: "numeric", month: "short", year: "numeric" },
  time: { hour: "numeric", minute: "2-digit" },
  datetime: { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" },
};

/** Renders a date in the viewer's own timezone (avoids server-timezone / hydration mismatches). */
export function LocalTime({
  value,
  variant = "datetime",
  className,
}: {
  value: Date | string;
  variant?: Variant;
  className?: string;
}) {
  const timestamp = new Date(value).getTime();
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    setText(new Intl.DateTimeFormat(undefined, FORMATS[variant]).format(new Date(timestamp)));
  }, [timestamp, variant]);

  return (
    <time dateTime={new Date(timestamp).toISOString()} className={className}>
      {text ?? "—"}
    </time>
  );
}
