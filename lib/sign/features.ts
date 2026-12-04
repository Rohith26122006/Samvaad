import type { FeatureVector, Hand, HandFrame } from "./types";
import { gaussian, type Rng } from "./random";

/** MediaPipe landmark indices used for normalization. */
const WRIST = 0;
const MIDDLE_MCP = 9;
const LANDMARKS_PER_HAND = 21;
const HAND_VALUES = LANDMARKS_PER_HAND * 3; // 63

/**
 * Layout (length 131):
 *   [0]            presence flag slot 0
 *   [1 .. 63]      slot 0 landmarks (wrist-relative, scaled, canonical orientation)
 *   [64]           presence flag slot 1
 *   [65 .. 127]    slot 1 landmarks
 *   [128 .. 130]   wrist1 - wrist0 offset divided by slot-0 hand size (zeros unless 2 hands)
 */
export const SLOT_LENGTH = 1 + HAND_VALUES; // 64
export const OFFSET_START = SLOT_LENGTH * 2; // 128
export const FEATURE_LENGTH = OFFSET_START + 3; // 131

const MIN_SCALE = 1e-6;

/** Slot order: Right-labelled hand first, then by x position (ascending). */
function orderHands(hands: Hand[]): Hand[] {
  return [...hands]
    .filter((h) => h.landmarks.length === LANDMARKS_PER_HAND)
    .sort((a, b) => {
      const ar = a.handedness === "Right" ? 0 : 1;
      const br = b.handedness === "Right" ? 0 : 1;
      if (ar !== br) return ar - br;
      return a.landmarks[WRIST].x - b.landmarks[WRIST].x;
    })
    .slice(0, 2);
}

function handSize(h: Hand): number {
  const w = h.landmarks[WRIST];
  const m = h.landmarks[MIDDLE_MCP];
  const d = Math.hypot(m.x - w.x, m.y - w.y, m.z - w.z);
  return d < MIN_SCALE ? MIN_SCALE : d;
}

function writeHand(out: number[], base: number, h: Hand, scale: number): void {
  const w = h.landmarks[WRIST];
  // Mirror left hands to a canonical (right-hand) orientation.
  const flip = h.handedness === "Left" ? -1 : 1;
  out[base] = 1; // presence flag
  for (let i = 0; i < LANDMARKS_PER_HAND; i++) {
    const p = h.landmarks[i];
    out[base + 1 + i * 3] = (flip * (p.x - w.x)) / scale;
    out[base + 1 + i * 3 + 1] = (p.y - w.y) / scale;
    out[base + 1 + i * 3 + 2] = (p.z - w.z) / scale;
  }
}

/** Converts a frame with 0, 1 or 2 hands to a fixed-length feature vector. */
export function toFeatureVector(frame: HandFrame): FeatureVector {
  const out: number[] = new Array(FEATURE_LENGTH).fill(0);
  const hands = orderHands(frame.hands);
  if (hands.length === 0) return out;

  const s0 = handSize(hands[0]);
  writeHand(out, 0, hands[0], s0);

  if (hands.length === 2) {
    writeHand(out, SLOT_LENGTH, hands[1], handSize(hands[1]));
    const w0 = hands[0].landmarks[WRIST];
    const w1 = hands[1].landmarks[WRIST];
    out[OFFSET_START] = (w1.x - w0.x) / s0;
    out[OFFSET_START + 1] = (w1.y - w0.y) / s0;
    out[OFFSET_START + 2] = (w1.z - w0.z) / s0;
  }
  return out;
}

export function handCount(features: FeatureVector): number {
  return (features[0] > 0.5 ? 1 : 0) + (features[SLOT_LENGTH] > 0.5 ? 1 : 0);
}

export type AugmentOptions = {
  /** Max in-plane rotation in radians (uniform +/-). */
  maxRotation?: number;
  /** Scale jitter fraction (uniform +/-). */
  scaleJitter?: number;
  /** Std-dev of gaussian noise added to each landmark value. */
  noise?: number;
};

/**
 * Light augmentation applied on a feature vector (training only):
 * one global small rotation in the image plane + scale + per-value jitter.
 * Presence flags and absent (zero) slots are left untouched.
 */
export function augmentFeatureVector(
  f: FeatureVector,
  rng: Rng,
  { maxRotation = 0.15, scaleJitter = 0.1, noise = 0.01 }: AugmentOptions = {},
): FeatureVector {
  const out = f.slice();
  const theta = (rng() * 2 - 1) * maxRotation;
  const scale = 1 + (rng() * 2 - 1) * scaleJitter;
  const cos = Math.cos(theta) * scale;
  const sin = Math.sin(theta) * scale;

  for (let slot = 0; slot < 2; slot++) {
    const base = slot * SLOT_LENGTH;
    if (f[base] < 0.5) continue;
    for (let i = 0; i < LANDMARKS_PER_HAND; i++) {
      const xi = base + 1 + i * 3;
      const x = f[xi];
      const y = f[xi + 1];
      out[xi] = x * cos - y * sin + gaussian(rng) * noise;
      out[xi + 1] = x * sin + y * cos + gaussian(rng) * noise;
      out[xi + 2] = f[xi + 2] * scale + gaussian(rng) * noise;
    }
  }
  if (f[0] > 0.5 && f[SLOT_LENGTH] > 0.5) {
    const x = f[OFFSET_START];
    const y = f[OFFSET_START + 1];
    out[OFFSET_START] = x * cos - y * sin + gaussian(rng) * noise;
    out[OFFSET_START + 1] = x * sin + y * cos + gaussian(rng) * noise;
    out[OFFSET_START + 2] = f[OFFSET_START + 2] * scale + gaussian(rng) * noise;
  }
  return out;
}
