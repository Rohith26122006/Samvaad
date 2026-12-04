import { test } from "node:test";
import assert from "node:assert/strict";
import { FEATURE_LENGTH, toFeatureVector } from "../features";
import { trainModel } from "../training";
import { createRng } from "../random";
import type { Sample } from "../dataset";
import type { Hand } from "../types";

// Synthetic "signs": each class has a distinct finger-curl pattern; no network, CPU backend.
function synth(label: string, k: number, rng: () => number): Sample {
  const landmarks = Array.from({ length: 21 }, (_, i) => ({
    x: 0.5 + Math.sin(i * (k + 1)) * 0.1 + (rng() - 0.5) * 0.01,
    y: 0.5 - (i / 21) * 0.3 * (1 + k * 0.4) + (rng() - 0.5) * 0.01,
    z: (rng() - 0.5) * 0.01,
  }));
  landmarks[0] = { x: 0.5, y: 0.5, z: 0 };
  landmarks[9] = { x: 0.5, y: 0.3, z: 0 };
  const hand: Hand = { landmarks, handedness: "Right", score: 1 };
  return { label, features: toFeatureVector({ timestamp: 0, hands: [hand] }) };
}

test("trainModel learns separable synthetic classes and reports metrics", async () => {
  const rng = createRng(4);
  const labels = ["A", "B", "C"];
  const samples: Sample[] = [];
  labels.forEach((l, k) => { for (let i = 0; i < 60; i++) samples.push(synth(l, k, rng)); });
  for (let i = 0; i < 60; i++) samples.push({ label: "NOTHING", features: new Array(FEATURE_LENGTH).fill(0) });

  const epochs: number[] = [];
  const res = await trainModel(samples, ["A", "B", "C", "NOTHING"], { epochs: 15, onEpoch: (s) => epochs.push(s.epoch) });
  assert.equal(epochs.length, 15);
  assert.ok(res.meta.valAccuracy > 0.9, `valAccuracy ${res.meta.valAccuracy}`);
  assert.equal(res.meta.featureLength, FEATURE_LENGTH);
  assert.equal(res.perClass.length, 4);
  const top = res.classifier.predict(samples[0].features)[0];
  assert.equal(top.label, "A");
  assert.ok(Math.abs(res.classifier.predict(samples[0].features).reduce((a, p) => a + p.confidence, 0) - 1) < 1e-3);
  assert.ok(res.worstConfusions.length <= 5);
});

test("trainModel refuses to train on one class", async () => {
  const rng = createRng(1);
  await assert.rejects(trainModel(Array.from({ length: 20 }, () => synth("A", 0, rng)), ["A", "B"]), /two different classes/);
});
