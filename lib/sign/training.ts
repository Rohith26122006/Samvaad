import type { Sample } from "./dataset";
import { splitDataset } from "./dataset";
import { FEATURE_LENGTH, augmentFeatureVector } from "./features";
import { createRng, shuffleInPlace } from "./random";
import { createClassifier, loadTf, type Classifier, type TF } from "./model";
import type { SignModelMeta } from "./types";

export type EpochStat = { epoch: number; loss: number; acc: number; valLoss: number; valAcc: number };

export type TrainOptions = {
  epochs: number;
  batchSize: number;
  learningRate: number;
  augment: boolean;
  /** Extra augmented copies per training sample. */
  augmentCopies: number;
  seed: number;
  onEpoch?: (s: EpochStat) => void;
  signal?: { cancelled: boolean };
};

export const DEFAULT_TRAIN_OPTIONS: Omit<TrainOptions, "onEpoch" | "signal"> = {
  epochs: 40,
  batchSize: 32,
  learningRate: 0.001,
  augment: true,
  augmentCopies: 2,
  seed: 1337,
};

export type ClassAccuracy = { label: string; total: number; correct: number; accuracy: number };
export type Confusion = { actual: string; predicted: string; count: number };

export type TrainResult = {
  classifier: Classifier;
  model: import("@tensorflow/tfjs").LayersModel;
  tf: TF;
  meta: SignModelMeta;
  perClass: ClassAccuracy[];
  worstConfusions: Confusion[];
  history: EpochStat[];
};

/** Dense(128, relu) -> Dropout(0.3) -> Dense(64, relu) -> Dense(classes, softmax). */
export function buildModel(tf: TF, numClasses: number) {
  const model = tf.sequential();
  model.add(tf.layers.dense({ inputShape: [FEATURE_LENGTH], units: 128, activation: "relu" }));
  model.add(tf.layers.dropout({ rate: 0.3 }));
  model.add(tf.layers.dense({ units: 64, activation: "relu" }));
  model.add(tf.layers.dense({ units: numClasses, activation: "softmax" }));
  return model;
}

function toTensors(tf: TF, samples: Sample[], classes: readonly string[]) {
  const index = new Map(classes.map((c, i) => [c, i]));
  const xs = tf.tensor2d(
    samples.map((s) => s.features),
    [samples.length, FEATURE_LENGTH],
  );
  const ys = tf.oneHot(
    tf.tensor1d(samples.map((s) => index.get(s.label) as number), "int32"),
    classes.length,
  );
  return { xs, ys };
}

/** Trains in the browser. Throws if there is not enough data to split. */
export async function trainModel(
  samples: Sample[],
  classes: readonly string[],
  options: Partial<TrainOptions> = {},
): Promise<TrainResult> {
  const opts = { ...DEFAULT_TRAIN_OPTIONS, ...options };
  const usedLabels = new Set(samples.map((s) => s.label));
  if (usedLabels.size < 2) throw new Error("Record at least two different classes before training.");

  const tf = await loadTf();
  const { train, val } = splitDataset(samples, 0.2, opts.seed);
  if (val.length === 0) throw new Error("Not enough samples to hold out a validation set.");

  let trainSet = train;
  if (opts.augment && opts.augmentCopies > 0) {
    const rng = createRng(opts.seed + 1);
    const extra: Sample[] = [];
    for (const s of train) {
      for (let k = 0; k < opts.augmentCopies; k++) {
        extra.push({ label: s.label, features: augmentFeatureVector(s.features, rng) });
      }
    }
    trainSet = shuffleInPlace([...train, ...extra], createRng(opts.seed + 2));
  }

  const model = buildModel(tf, classes.length);
  model.compile({
    optimizer: tf.train.adam(opts.learningRate),
    loss: "categoricalCrossentropy",
    metrics: ["accuracy"],
  });

  const t = toTensors(tf, trainSet, classes);
  const v = toTensors(tf, val, classes);
  const history: EpochStat[] = [];

  try {
    await model.fit(t.xs, t.ys, {
      epochs: opts.epochs,
      batchSize: opts.batchSize,
      shuffle: true,
      validationData: [v.xs, v.ys],
      callbacks: {
        onEpochEnd: async (epoch, logs) => {
          const l = (logs ?? {}) as Record<string, number>;
          const stat: EpochStat = {
            epoch: epoch + 1,
            loss: l.loss ?? 0,
            acc: l.acc ?? l.accuracy ?? 0,
            valLoss: l.val_loss ?? 0,
            valAcc: l.val_acc ?? l.val_accuracy ?? 0,
          };
          history.push(stat);
          opts.onEpoch?.(stat);
          if (opts.signal?.cancelled) model.stopTraining = true;
          await tf.nextFrame();
        },
      },
    });
  } finally {
    t.xs.dispose();
    t.ys.dispose();
    v.xs.dispose();
    v.ys.dispose();
  }

  const classifier = createClassifier(tf, model, classes);
  const evalResult = evaluate(classifier, val, classes);
  const meta: SignModelMeta = {
    classes: [...classes],
    featureLength: FEATURE_LENGTH,
    trainedAt: new Date().toISOString(),
    valAccuracy: evalResult.accuracy,
    numSamples: samples.length,
  };
  return {
    classifier,
    model,
    tf,
    meta,
    perClass: evalResult.perClass,
    worstConfusions: evalResult.confusions.slice(0, 5),
    history,
  };
}

export function evaluate(
  classifier: Classifier,
  samples: Sample[],
  classes: readonly string[],
): { accuracy: number; perClass: ClassAccuracy[]; confusions: Confusion[] } {
  const totals = new Map<string, { total: number; correct: number }>();
  const pairs = new Map<string, number>();
  let correct = 0;
  for (const s of samples) {
    const pred = classifier.predict(s.features)[0].label;
    const row = totals.get(s.label) ?? { total: 0, correct: 0 };
    row.total++;
    if (pred === s.label) {
      row.correct++;
      correct++;
    } else {
      const key = `${s.label}\u0000${pred}`;
      pairs.set(key, (pairs.get(key) ?? 0) + 1);
    }
    totals.set(s.label, row);
  }
  const perClass: ClassAccuracy[] = classes
    .filter((c) => totals.has(c))
    .map((c) => {
      const r = totals.get(c) as { total: number; correct: number };
      return { label: c, total: r.total, correct: r.correct, accuracy: r.correct / r.total };
    })
    .sort((a, b) => a.accuracy - b.accuracy);
  const confusions: Confusion[] = [...pairs.entries()]
    .map(([k, count]) => {
      const [actual, predicted] = k.split("\u0000");
      return { actual, predicted, count };
    })
    .sort((a, b) => b.count - a.count);
  return { accuracy: samples.length ? correct / samples.length : 0, perClass, confusions };
}
