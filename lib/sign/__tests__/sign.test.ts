import { test } from "node:test";
import assert from "node:assert/strict";
import { FEATURE_LENGTH, SLOT_LENGTH, OFFSET_START, toFeatureVector, augmentFeatureVector, handCount } from "../features";
import { StablePredictor } from "../smoothing";
import { WordBuilder } from "../word-builder";
import { CLASSES, WORD_SIGNS } from "../vocabulary";
import { balanceReport, countsByClass, parseDataset, serializeDataset, splitDataset, type Sample } from "../dataset";
import { createRng } from "../random";
import type { Hand, HandFrame, Handedness } from "../types";

function makeHand(handedness: Handedness, ox = 0.5, oy = 0.5, s = 0.2, seed = 1): Hand {
  const rng = createRng(seed);
  const landmarks = Array.from({ length: 21 }, (_, i) => ({
    x: ox + (rng() - 0.5) * s + (i === 9 ? 0 : 0),
    y: oy - (i / 21) * s,
    z: (rng() - 0.5) * 0.05,
  }));
  landmarks[0] = { x: ox, y: oy, z: 0 };
  landmarks[9] = { x: ox + 0.01, y: oy - s, z: 0 };
  return { landmarks, handedness, score: 0.95 };
}
const frame = (...hands: Hand[]): HandFrame => ({ timestamp: 0, hands });

test("feature length and zero hands", () => {
  assert.equal(FEATURE_LENGTH, 131);
  const f = toFeatureVector(frame());
  assert.equal(f.length, FEATURE_LENGTH);
  assert.ok(f.every((v) => v === 0));
  assert.equal(handCount(f), 0);
});

test("one hand: wrist is origin, slot 1 empty, presence flags", () => {
  const f = toFeatureVector(frame(makeHand("Right")));
  assert.equal(f[0], 1);
  assert.equal(f[1], 0); assert.equal(f[2], 0); assert.equal(f[3], 0); // wrist at origin
  assert.equal(f[SLOT_LENGTH], 0);
  assert.ok(f.slice(SLOT_LENGTH, FEATURE_LENGTH).every((v) => v === 0));
  assert.equal(handCount(f), 1);
});

test("translation and scale invariance", () => {
  const a = toFeatureVector(frame(makeHand("Right", 0.3, 0.6, 0.2, 7)));
  const b = toFeatureVector(frame(makeHand("Right", 0.6, 0.4, 0.2, 7)));
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9));
  const h1 = makeHand("Right", 0.5, 0.5, 0.2, 3);
  const h2: Hand = { ...h1, landmarks: h1.landmarks.map((p) => ({ x: 0.5 + (p.x - 0.5) * 2, y: 0.5 + (p.y - 0.5) * 2, z: p.z * 2 })) };
  const fa = toFeatureVector(frame(h1));
  const fb = toFeatureVector(frame(h2));
  fa.forEach((v, i) => assert.ok(Math.abs(v - fb[i]) < 1e-9));
});

test("left hand is mirrored to canonical orientation", () => {
  const right = makeHand("Right", 0.5, 0.5, 0.2, 5);
  const left: Hand = {
    handedness: "Left",
    score: 1,
    landmarks: right.landmarks.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z })), // true mirror image
  };
  const fr = toFeatureVector(frame(right));
  const fl = toFeatureVector(frame(left));
  fr.forEach((v, i) => assert.ok(Math.abs(v - fl[i]) < 1e-9, `index ${i}`));
});

test("two hands: ordered by handedness then x, with wrist offset", () => {
  const r = makeHand("Right", 0.3, 0.5, 0.2, 1);
  const l = makeHand("Left", 0.7, 0.5, 0.2, 2);
  const f1 = toFeatureVector(frame(l, r));
  const f2 = toFeatureVector(frame(r, l));
  f1.forEach((v, i) => assert.equal(v, f2[i])); // input order irrelevant
  assert.equal(f1[0], 1); assert.equal(f1[SLOT_LENGTH], 1);
  assert.ok(Math.abs(f1[OFFSET_START] - 0.4 / Math.hypot(0.01, 0.2)) < 1e-9);
  // same handedness twice: x order decides
  const a = makeHand("Right", 0.8, 0.5, 0.2, 1);
  const b = makeHand("Right", 0.2, 0.5, 0.2, 2);
  const g = toFeatureVector(frame(a, b));
  assert.ok(g[OFFSET_START] > 0); // second slot (right-most) minus first (left-most) is positive
  assert.equal(handCount(g), 2);
});

test("augmentation keeps flags and absent slots", () => {
  const f = toFeatureVector(frame(makeHand("Right")));
  const g = augmentFeatureVector(f, createRng(9));
  assert.equal(g.length, FEATURE_LENGTH);
  assert.equal(g[0], 1);
  assert.ok(g.slice(SLOT_LENGTH).every((v) => v === 0));
  assert.notDeepEqual(g, f);
});

test("StablePredictor: needs N frames, locks, releases on NOTHING", () => {
  const p = new StablePredictor({ threshold: 0.8, stableFrames: 3 });
  const A = { label: "A", confidence: 0.95 };
  assert.equal(p.update(A), null);
  assert.equal(p.update(A), null);
  assert.equal(p.update(A), "A");
  for (let i = 0; i < 10; i++) assert.equal(p.update(A), null); // locked: no repeats
  assert.equal(p.update({ label: "A", confidence: 0.3 }), null); // uncertain keeps lock
  assert.equal(p.update(A), null);
  p.update({ label: "NOTHING", confidence: 0.9 });
  assert.equal(p.update(A), null); assert.equal(p.update(A), null);
  assert.equal(p.update(A), "A"); // allowed again after release
  // low confidence never accepts; flicker resets the count
  const q = new StablePredictor({ threshold: 0.8, stableFrames: 3 });
  q.update({ label: "B", confidence: 0.9 }); q.update({ label: "C", confidence: 0.9 });
  q.update({ label: "B", confidence: 0.9 }); q.update({ label: "B", confidence: 0.9 });
  assert.equal(q.update({ label: "B", confidence: 0.79 }), null);
  assert.equal(q.update(null), null);
});

test("WordBuilder: letters, SPACE, pause, send, words, backspace", () => {
  const w = new WordBuilder({ pauseMs: 1500 });
  assert.deepEqual(w.push("H", 0), []); w.push("I", 100);
  assert.equal(w.buffer, "HI");
  assert.deepEqual(w.tick(1000), []);
  assert.deepEqual(w.tick(1700), ["HI"]);
  assert.equal(w.buffer, "");
  w.push("O", 0); w.push("K", 10);
  assert.deepEqual(w.push("SPACE", 20), ["OK"]);
  assert.deepEqual(w.push("SPACE", 30), []); // empty buffer: nothing
  w.push("A", 0); w.push("B", 1); w.backspace(2);
  assert.equal(w.buffer, "A");
  assert.deepEqual(w.send(), ["A"]);
  w.push("N", 0);
  assert.deepEqual(w.push("THANK_YOU", 5), ["N", "Thank you"]); // flush first, then word
  assert.deepEqual(w.push("NOTHING", 6), []);
  w.push("Z", 0); w.clear(); assert.equal(w.buffer, "");
});

test("vocabulary: 26 letters + words + 2 specials, unique", () => {
  assert.equal(CLASSES.length, 26 + WORD_SIGNS.length + 2);
  assert.equal(new Set(CLASSES).size, CLASSES.length);
  assert.ok(CLASSES.includes("NOTHING") && CLASSES.includes("SPACE"));
});

test("dataset: split is stratified + deterministic; import validates", () => {
  const rng = createRng(2);
  const samples: Sample[] = [];
  for (const label of ["A", "B", "NOTHING"]) for (let i = 0; i < 50; i++) samples.push({ label, features: Array.from({ length: FEATURE_LENGTH }, () => rng()) });
  const s1 = splitDataset(samples, 0.2, 5);
  const s2 = splitDataset(samples, 0.2, 5);
  assert.deepEqual(s1.val.map((s) => s.features[0]), s2.val.map((s) => s.features[0]));
  assert.equal(s1.val.length, 30);
  for (const c of ["A", "B", "NOTHING"]) assert.equal(s1.val.filter((s) => s.label === c).length, 10);
  const json = serializeDataset(samples, CLASSES);
  const ok = parseDataset(json, CLASSES);
  assert.ok(ok.ok && ok.samples.length === 150 && ok.skipped === 0);
  const bad = parseDataset(JSON.stringify({ featureLength: 5, samples: [] }), CLASSES);
  assert.ok(!bad.ok);
  const mixed = JSON.parse(json); mixed.samples.push({ label: "ZZZ", features: [] });
  const m = parseDataset(JSON.stringify(mixed), CLASSES);
  assert.ok(m.ok && m.skipped === 1);
  const rep = balanceReport(countsByClass(samples, CLASSES));
  assert.ok(rep.underSampled.includes("C") && rep.underSampled.includes("A"));
});
