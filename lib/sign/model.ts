import type { Prediction, SignModelMeta } from "./types";
import { FEATURE_LENGTH } from "./features";

/** TensorFlow.js is imported lazily so unrelated pages never download it. */
export type TF = typeof import("@tensorflow/tfjs");
export async function loadTf(): Promise<TF> {
  return import("@tensorflow/tfjs");
}

export const MODEL_BASE_URL = "/models/asl";

export type ModelState =
  | { status: "loading" }
  /** No trained model files deployed. NOT an error: the UI shows "Model not trained yet". */
  | { status: "missing" }
  | { status: "ready"; meta: SignModelMeta }
  | { status: "error"; message: string };

export interface Classifier {
  readonly classes: readonly string[];
  /** All classes, sorted by probability (descending). */
  predict(features: number[]): Prediction[];
  dispose(): void;
}

export function createClassifier(
  tf: TF,
  model: import("@tensorflow/tfjs").LayersModel,
  classes: readonly string[],
): Classifier {
  return {
    classes,
    predict(features: number[]): Prediction[] {
      const probs = tf.tidy(() => {
        const input = tf.tensor2d([features], [1, features.length]);
        const out = model.predict(input) as import("@tensorflow/tfjs").Tensor;
        return out.dataSync() as Float32Array;
      });
      const preds: Prediction[] = [];
      for (let i = 0; i < classes.length; i++) {
        preds.push({ label: classes[i], confidence: probs[i] ?? 0 });
      }
      return preds.sort((a, b) => b.confidence - a.confidence);
    },
    dispose() {
      model.dispose();
    },
  };
}

function isMeta(x: unknown): x is SignModelMeta {
  if (!x || typeof x !== "object") return false;
  const m = x as Partial<SignModelMeta>;
  return (
    Array.isArray(m.classes) &&
    m.classes.every((c) => typeof c === "string") &&
    typeof m.featureLength === "number" &&
    typeof m.trainedAt === "string" &&
    typeof m.valAccuracy === "number"
  );
}

/**
 * Loads /models/asl/meta.json + model.json (static files from public/).
 * Missing files => { status: "missing" } and no classifier (the app emits NOTHING).
 */
export async function loadAslModel(
  baseUrl: string = MODEL_BASE_URL,
): Promise<{ state: ModelState; classifier: Classifier | null }> {
  let meta: SignModelMeta;
  try {
    const res = await fetch(`${baseUrl}/meta.json`, { cache: "no-store" });
    if (!res.ok) return { state: { status: "missing" }, classifier: null };
    const json: unknown = await res.json();
    if (!isMeta(json)) return { state: { status: "missing" }, classifier: null };
    meta = json;
  } catch {
    // Network error or non-JSON body (e.g. an HTML 404 page): treat as not deployed.
    return { state: { status: "missing" }, classifier: null };
  }

  if (meta.featureLength !== FEATURE_LENGTH) {
    return {
      state: {
        status: "error",
        message: `Model expects ${meta.featureLength} features but this app produces ${FEATURE_LENGTH}. Re-train the model.`,
      },
      classifier: null,
    };
  }

  try {
    const tf = await loadTf();
    const model = await tf.loadLayersModel(`${baseUrl}/model.json`);
    return { state: { status: "ready", meta }, classifier: createClassifier(tf, model, meta.classes) };
  } catch (e) {
    return {
      state: {
        status: "error",
        message: e instanceof Error ? `Could not load model: ${e.message}` : "Could not load model.",
      },
      classifier: null,
    };
  }
}
