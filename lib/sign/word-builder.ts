import {
  NOTHING_LABEL,
  SPACE_LABEL,
  displayForLabel,
  isLetterLabel,
  wordSignFor,
} from "./vocabulary";

export type WordBuilderOptions = {
  /** Commit the buffer after this much time with no new accepted sign. */
  pauseMs: number;
  /** Max buffer length (matches the API limit of 80 chars). */
  maxLength: number;
};

export const DEFAULT_WORD_OPTIONS: WordBuilderOptions = {
  pauseMs: 1500,
  maxLength: 80,
};

/**
 * Collects accepted letters into a word buffer and decides when to commit text.
 * Pure logic: time is passed in, nothing here touches the DOM, timers or network.
 * Every method that can commit returns the list of committed strings (in order).
 */
export class WordBuilder {
  private opts: WordBuilderOptions;
  private buf = "";
  private lastInputAt = 0;

  constructor(opts: Partial<WordBuilderOptions> = {}) {
    this.opts = { ...DEFAULT_WORD_OPTIONS, ...opts };
  }

  configure(opts: Partial<WordBuilderOptions>): void {
    this.opts = { ...this.opts, ...opts };
  }

  get buffer(): string {
    return this.buf;
  }

  /** Feed an accepted label. */
  push(label: string, now: number): string[] {
    if (label === NOTHING_LABEL) return [];
    const out: string[] = [];

    if (label === SPACE_LABEL) {
      this.commitInto(out);
      return out;
    }

    const word = wordSignFor(label);
    if (word) {
      this.commitInto(out); // flush pending letters first, keeps order
      out.push(word.display);
      this.lastInputAt = now;
      return out;
    }

    if (isLetterLabel(label)) {
      if (this.buf.length >= this.opts.maxLength) this.commitInto(out);
      this.buf += label;
      this.lastInputAt = now;
    }
    return out;
  }

  /** Call periodically; commits the buffer after the configured pause. */
  tick(now: number): string[] {
    if (this.buf && now - this.lastInputAt >= this.opts.pauseMs) {
      const out: string[] = [];
      this.commitInto(out);
      return out;
    }
    return [];
  }

  /** Manual "Send" button. */
  send(): string[] {
    const out: string[] = [];
    this.commitInto(out);
    return out;
  }

  backspace(now: number): void {
    this.buf = this.buf.slice(0, -1);
    this.lastInputAt = now;
  }

  clear(): void {
    this.buf = "";
  }

  private commitInto(out: string[]): void {
    const text = this.buf.trim();
    this.buf = "";
    if (text) out.push(text);
  }
}

/** Display text for a label (re-exported for UI convenience). */
export { displayForLabel };
