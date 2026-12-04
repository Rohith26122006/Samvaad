import type { Prediction } from "./types";
import { NOTHING_LABEL } from "./vocabulary";

export type StablePredictorOptions = {
  /** Minimum confidence to count a frame toward stability. */
  threshold: number;
  /** Consecutive qualifying frames needed to accept a label. */
  stableFrames: number;
  /** NOTHING (or no hands) with at least this confidence releases the lock. */
  releaseThreshold: number;
};

export const DEFAULT_STABLE_OPTIONS: StablePredictorOptions = {
  threshold: 0.8,
  stableFrames: 12,
  releaseThreshold: 0.6,
};

/**
 * Accepts a label only after it has been the confident top prediction for N
 * consecutive frames, then LOCKS that label so holding a sign does not repeat it.
 * The lock is released by NOTHING / no hands. A different stable label is
 * accepted without needing NOTHING in between.
 * To type a double letter ("LL") the signer relaxes the hands (NOTHING) between them.
 */
export class StablePredictor {
  private opts: StablePredictorOptions;
  private candidate: string | null = null;
  private count = 0;
  private locked: string | null = null;

  constructor(opts: Partial<StablePredictorOptions> = {}) {
    this.opts = { ...DEFAULT_STABLE_OPTIONS, ...opts };
  }

  configure(opts: Partial<StablePredictorOptions>): void {
    this.opts = { ...this.opts, ...opts };
  }

  /** 0..1 progress toward accepting the current candidate (for UI). */
  get progress(): number {
    return this.candidate ? Math.min(1, this.count / this.opts.stableFrames) : 0;
  }

  get lockedLabel(): string | null {
    return this.locked;
  }

  reset(): void {
    this.candidate = null;
    this.count = 0;
    this.locked = null;
  }

  /**
   * @param pred top prediction for this frame, or null when there is no prediction
   *             (no hands / model unavailable).
   * @returns the newly accepted label, or null.
   */
  update(pred: Prediction | null): string | null {
    if (!pred) {
      this.candidate = null;
      this.count = 0;
      this.locked = null;
      return null;
    }

    if (pred.label === NOTHING_LABEL) {
      this.candidate = null;
      this.count = 0;
      if (pred.confidence >= this.opts.releaseThreshold) this.locked = null;
      return null;
    }

    if (pred.confidence < this.opts.threshold) {
      this.candidate = null;
      this.count = 0;
      return null; // lock is kept: uncertain frames never re-trigger
    }

    if (pred.label === this.locked) {
      this.candidate = null;
      this.count = 0;
      return null;
    }

    if (pred.label === this.candidate) {
      this.count++;
    } else {
      this.candidate = pred.label;
      this.count = 1;
    }

    if (this.count >= this.opts.stableFrames) {
      this.locked = pred.label;
      this.candidate = null;
      this.count = 0;
      return pred.label;
    }
    return null;
  }
}
