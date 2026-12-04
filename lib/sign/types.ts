/** A single MediaPipe hand landmark (normalized image coordinates; z is relative depth). */
export type Landmark = { x: number; y: number; z: number };

/**
 * Handedness exactly as reported by MediaPipe for the RAW (un-mirrored) video frame.
 * The same convention is used for training and inference, so it stays consistent
 * even though MediaPipe's own label assumes a mirrored selfie image.
 */
export type Handedness = "Left" | "Right";

export type Hand = {
  /** 21 landmarks. */
  landmarks: Landmark[];
  handedness: Handedness;
  /** Handedness score 0..1. */
  score: number;
};

export type HandFrame = {
  /** performance.now() timestamp of the frame. */
  timestamp: number;
  /** 0, 1 or 2 hands. */
  hands: Hand[];
};

export type FeatureVector = number[];

export type Prediction = { label: string; confidence: number };

export type SignModelMeta = {
  classes: string[];
  featureLength: number;
  trainedAt: string; // ISO
  valAccuracy: number; // 0..1
  numSamples?: number;
};
