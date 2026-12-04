import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSignCaption, type CaptionPayload, type SignCaptionDeps, type SegmentInfo } from "../sign-caption";
import { SlidingWindowLimiter } from "../rate-limit";

const USER = { id: "u1", name: "Asha" };
const UUID = "3f2b8c1e-5d4a-4b6f-9a7c-1e2d3c4b5a69";
const START = new Date("2026-11-26T10:00:00Z");
const NOW = new Date("2026-11-26T10:00:42Z");

function deps(over: Partial<SignCaptionDeps> = {}) {
  const published: { lectureId: string; payload: CaptionPayload }[] = [];
  const store = new Map<string, { seg: SegmentInfo; authorId: string }>();
  const d: SignCaptionDeps = {
    rateLimit: () => ({ ok: true }),
    assertLectureAccess: async () => ({ status: "LIVE", actualStart: START }),
    createSegment: async (i) => {
      const ex = store.get(i.clientSegmentId);
      if (ex) return ex.authorId === i.authorId ? { kind: "duplicate", segment: ex.seg } : { kind: "conflict" };
      const seg = { clientSegmentId: i.clientSegmentId, text: i.text, offsetMs: i.offsetMs, timestamp: i.timestamp };
      store.set(i.clientSegmentId, { seg, authorId: i.authorId });
      return { kind: "created", segment: seg };
    },
    publish: async (lectureId, payload) => { published.push({ lectureId, payload }); },
    now: () => NOW,
    ...over,
  };
  return { d, published, store };
}
const call = (body: unknown, d: SignCaptionDeps, user: typeof USER | null = USER) =>
  handleSignCaption({ user, lectureId: "L1", body }, d);

test("401 when signed out", async () => {
  const { d } = deps();
  assert.equal((await call({}, d, null)).status, 401);
});

test("201 happy path: server-side offset, SIGN payload with author, published once", async () => {
  const { d, published, store } = deps();
  const r = await call({ clientSegmentId: UUID, text: "  HELLO  " }, d);
  assert.equal(r.status, 201);
  assert.equal(r.body.offsetMs, 42000);
  assert.equal(store.get(UUID)?.seg.text, "HELLO"); // trimmed
  assert.equal(published.length, 1);
  assert.equal(published[0].lectureId, "L1");
  assert.deepEqual(published[0].payload, {
    id: UUID, text: "HELLO", offsetMs: 42000, source: "SIGN", isFinal: true, sentAt: NOW.toISOString(), author: "Asha",
  });
});

test("403 not enrolled, 404 missing lecture", async () => {
  const forbid = deps({ assertLectureAccess: async () => { throw new Error("FORBIDDEN"); } });
  assert.equal((await call({ clientSegmentId: UUID, text: "A" }, forbid.d)).status, 403);
  assert.equal(forbid.published.length, 0);
  const missing = deps({ assertLectureAccess: async () => { throw new Error("NOT_FOUND"); } });
  assert.equal((await call({ clientSegmentId: UUID, text: "A" }, missing.d)).status, 404);
});

test("409 when lecture is not LIVE (every other status)", async () => {
  for (const status of ["SCHEDULED", "COMPLETED", "CANCELLED"] as const) {
    const { d, store } = deps({ assertLectureAccess: async () => ({ status, actualStart: START }) });
    assert.equal((await call({ clientSegmentId: UUID, text: "A" }, d)).status, 409, status);
    assert.equal(store.size, 0);
  }
});

test("422 on bad bodies", async () => {
  const { d, store } = deps();
  const bad: unknown[] = [
    null, {}, { clientSegmentId: "nope", text: "A" }, { clientSegmentId: UUID, text: "" }, { clientSegmentId: UUID, text: "   " },
    { clientSegmentId: UUID, text: "x".repeat(81) }, { clientSegmentId: UUID, text: "<script>" }, { clientSegmentId: UUID, text: "a\nb" },
    { clientSegmentId: UUID, text: 5 },
  ];
  for (const b of bad) assert.equal((await call(b, d)).status, 422, JSON.stringify(b));
  assert.equal(store.size, 0);
  assert.equal((await call({ clientSegmentId: UUID, text: "x".repeat(80) }, d)).status, 201); // boundary ok
});

test("429 with Retry-After; limiter is 5 per 3s per user", async () => {
  const lim = new SlidingWindowLimiter(5, 3000);
  const { d } = deps({ rateLimit: (id) => lim.check(id, 1000) });
  for (let i = 0; i < 5; i++) assert.equal((await call({ clientSegmentId: crypto.randomUUID(), text: "A" }, d)).status, 201);
  const r = await call({ clientSegmentId: crypto.randomUUID(), text: "A" }, d);
  assert.equal(r.status, 429);
  assert.equal(r.headers?.["Retry-After"], "3");
  assert.deepEqual(lim.check("u1", 4001), { ok: true }); // window slid
  assert.deepEqual(lim.check("other", 1000), { ok: true }); // per-user
});

test("duplicate id: stored once, answered 200 duplicate, original text kept, re-published from the stored row", async () => {
  const { d, published, store } = deps();
  assert.equal((await call({ clientSegmentId: UUID, text: "FIRST" }, d)).status, 201);
  const r = await call({ clientSegmentId: UUID, text: "CHANGED" }, d);
  assert.equal(r.status, 200);
  assert.equal(r.body.duplicate, true);
  assert.equal(store.size, 1);
  assert.equal(store.get(UUID)?.seg.text, "FIRST");
  assert.ok(published.every((p) => p.payload.text === "FIRST"));
});

test("same id from another author is refused (409), and publish failure is 502 but persisted", async () => {
  const { d } = deps();
  await call({ clientSegmentId: UUID, text: "A" }, d);
  const other = await handleSignCaption({ user: { id: "u2", name: "Ravi" }, lectureId: "L1", body: { clientSegmentId: UUID, text: "B" } }, d);
  assert.equal(other.status, 409);
  const f = deps({ publish: async () => { throw new Error("ably down"); } });
  const r = await call({ clientSegmentId: UUID, text: "A" }, f.d);
  assert.equal(r.status, 502);
  assert.equal(f.store.size, 1);
});

import { formatOffset, formatSignTranscriptLine } from "../transcript-format";
test("transcript TXT line format for SIGN segments", () => {
  assert.equal(formatSignTranscriptLine({ offsetMs: 42000, text: "HELLO", author: { name: "Asha" } }), "[00:42] (Asha, sign) HELLO");
  assert.equal(formatSignTranscriptLine({ offsetMs: 1000, text: "Yes", author: null }), "[00:01] (sign) Yes");
  assert.equal(formatOffset(3725000), "1:02:05");
  assert.equal(formatOffset(-5), "00:00");
});
