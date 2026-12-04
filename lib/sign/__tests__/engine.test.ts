import { test } from "node:test";
import assert from "node:assert/strict";
import { SignRecognitionEngine } from "../engine";
import { createRng } from "../random";
import type { Classifier } from "../model";
import type { Hand, HandFrame, Prediction } from "../types";

const hand = (): Hand => ({
  landmarks: Array.from({ length: 21 }, (_, i) => ({ x: 0.5, y: 0.5 - i * 0.01, z: 0 })),
  handedness: "Right",
  score: 1,
});
const FRAME: HandFrame = { timestamp: 0, hands: [hand()] };

function fakeClassifier(sequence: () => Prediction): Classifier {
  return { classes: ["A", "B", "NOTHING"], predict: () => [sequence()], dispose() {} };
}

type Call = { clientSegmentId: string; text: string };
function mockFetch(statuses: number[]) {
  const calls: Call[] = [];
  let i = 0;
  const impl = (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Call;
    calls.push(body);
    const s = statuses[Math.min(i++, statuses.length - 1)];
    if (s === -1) throw new TypeError("network down");
    return { ok: s >= 200 && s < 300, status: s } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

async function flush() { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); }

test("without a classifier nothing is ever sent", async () => {
  const f = mockFetch([200]);
  const e = new SignRecognitionEngine({ lectureId: "L1", fetchImpl: f.impl, sleep: async () => {} });
  for (let i = 0; i < 100; i++) e.processFrame(FRAME, i * 33);
  e.tick(100000); e.send();
  await flush();
  assert.equal(f.calls.length, 0);
  assert.equal(e.snapshot.guess, null);
});

test("letters become one word, committed on pause, with retry re-using the id", async () => {
  const f = mockFetch([-1, 503, 200]); // network error, 5xx, then success
  const seq = ["H", "H", "I"]; let n = 0;
  const e = new SignRecognitionEngine({ lectureId: "L1", fetchImpl: f.impl, sleep: async () => {}, uuid: () => "id-" + (++n) });
  e.configure({ stableFrames: 3, threshold: 0.8, pauseMs: 1500 });
  let label = "H";
  e.setClassifier(fakeClassifier(() => ({ label, confidence: 0.95 })));
  let t = 0;
  for (let i = 0; i < 3; i++) e.processFrame(FRAME, (t += 33)); // accept H
  label = "NOTHING"; e.processFrame(FRAME, (t += 33)); // release
  label = "I";
  for (let i = 0; i < 3; i++) e.processFrame(FRAME, (t += 33)); // accept I
  assert.equal(e.snapshot.pendingWord, "HI");
  e.tick(t + 500); assert.equal(f.calls.length, 0);
  e.tick(t + 2000);
  await flush();
  assert.equal(f.calls.length, 3);
  assert.ok(f.calls.every((c) => c.text === "HI" && c.clientSegmentId === "id-1")); // same id on every retry
  assert.equal(e.snapshot.lastCommitted?.text, "HI");
  assert.equal(e.snapshot.publishError, null);
});

test("409 is permanent (no retry) and surfaces a message; order is preserved", async () => {
  const f = mockFetch([409]);
  const e = new SignRecognitionEngine({ lectureId: "L1", fetchImpl: f.impl, sleep: async () => {} });
  e.configure({ stableFrames: 2 });
  e.setClassifier(fakeClassifier(() => ({ label: "YES", confidence: 0.99 })));
  e.processFrame(FRAME, 1); e.processFrame(FRAME, 2); // word sign commits immediately
  await flush();
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].text, "Yes");
  assert.match(e.snapshot.publishError ?? "", /not live/);
});

test("SPACE commits, Send commits, held sign does not repeat", async () => {
  const f = mockFetch([200]); const rng = createRng(1); void rng;
  const e = new SignRecognitionEngine({ lectureId: "L1", fetchImpl: f.impl, sleep: async () => {} });
  e.configure({ stableFrames: 2 });
  let label = "O";
  e.setClassifier(fakeClassifier(() => ({ label, confidence: 0.99 })));
  let t = 0;
  for (let i = 0; i < 30; i++) e.processFrame(FRAME, (t += 33)); // held for 30 frames
  assert.equal(e.snapshot.pendingWord, "O");
  label = "SPACE";
  e.processFrame(FRAME, (t += 33)); e.processFrame(FRAME, (t += 33));
  await flush();
  assert.deepEqual(f.calls.map((c) => c.text), ["O"]);
  label = "K"; e.processFrame(FRAME, (t += 33)); e.processFrame(FRAME, (t += 33));
  e.send(); await flush();
  assert.deepEqual(f.calls.map((c) => c.text), ["O", "K"]);
});
