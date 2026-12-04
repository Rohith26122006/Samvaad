/** mm:ss (or h:mm:ss) from a millisecond offset. */
export function formatOffset(offsetMs: number): string {
  const total = Math.max(0, Math.floor(offsetMs / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** TXT line for a SIGN segment: "[00:42] (Asha, sign) HELLO". Speech lines keep their existing format. */
export function formatSignTranscriptLine(seg: { offsetMs: number; text: string; author?: { name: string } | null }): string {
  const who = seg.author?.name?.trim();
  return `[${formatOffset(seg.offsetMs)}] (${who ? `${who}, sign` : "sign"}) ${seg.text}`;
}
