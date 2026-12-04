/**
 * Single source of truth for everything the sign classifier can output.
 *
 * Covers the American Sign Language (ASL) one-handed fingerspelling alphabet
 * (A-Z; note that J and Z involve motion in natural signing, so train a
 * consistent end/hold pose for static capture), plus a starter set of
 * static/near-static classroom word signs. Edit WORD_SIGNS freely, but note:
 * changing CLASSES changes the model output size, so any change requires
 * re-training and re-deploying the model.
 */

export const ASL_LETTERS: readonly string[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export type WordSign = {
  /** Stable class label used in training data and model meta. UPPER_SNAKE_CASE. */
  label: string;
  /** Text that is published as the caption when this sign is recognized. */
  display: string;
};

/** Starter set of classroom signs (verified ASL static/near-static holds). */
export const WORD_SIGNS: readonly WordSign[] = [
  { label: "YES", display: "Yes" },
  { label: "NO", display: "No" },
  { label: "HELP", display: "Help" },
  { label: "REPEAT", display: "Please repeat" },
  { label: "QUESTION", display: "I have a question" },
  { label: "THANK_YOU", display: "Thank you" },
  { label: "UNDERSTAND", display: "I understand" },
  { label: "WAIT", display: "Wait" },
  { label: "GOOD", display: "Good" },
  { label: "STOP", display: "Stop" },
];

/** SPACE = end of the current word. NOTHING = no sign / hands resting (mandatory class). */
export const SPECIAL = ["SPACE", "NOTHING"] as const;
export type SpecialLabel = (typeof SPECIAL)[number];

/** Ordered class list used for training AND inference. Index = model output index. */
export const CLASSES: readonly string[] = [
  ...ASL_LETTERS,
  ...WORD_SIGNS.map((w) => w.label),
  ...SPECIAL,
];

export const NOTHING_LABEL: SpecialLabel = "NOTHING";
export const SPACE_LABEL: SpecialLabel = "SPACE";

export function isLetterLabel(label: string): boolean {
  return label.length === 1 && ASL_LETTERS.includes(label);
}

export function wordSignFor(label: string): WordSign | undefined {
  return WORD_SIGNS.find((w) => w.label === label);
}

/** Human friendly name for UI (letters stay as-is, words use their display text). */
export function displayForLabel(label: string): string {
  const w = wordSignFor(label);
  if (w) return w.display;
  if (label === SPACE_LABEL) return "Space";
  if (label === NOTHING_LABEL) return "Nothing";
  return label;
}
