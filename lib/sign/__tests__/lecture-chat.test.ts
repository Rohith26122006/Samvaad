import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleLectureChat, type LectureChatDeps } from "../../chat/lecture-chat";
import type { ChatMessagePayload } from "../../realtime/types";

const STUDENT = { id: "s1", name: "Riya", role: "STUDENT" as const };
const TEACHER = { id: "t1", name: "Prof. Rao", role: "TEACHER" as const };
const UUID = "3f2b8c1e-5d4a-4b6f-9a7c-1e2d3c4b5a69";
const START = new Date("2026-12-04T10:00:00Z");
const NOW = new Date("2026-12-04T10:01:05Z");

function makeDeps(over: Partial<LectureChatDeps> = {}) {
  const published: { lectureId: string; payload: ChatMessagePayload }[] = [];
  const deps: LectureChatDeps = {
    rateLimit: () => ({ ok: true }),
    assertLectureAccess: async () => ({ status: "LIVE", actualStart: START }),
    publish: async (lectureId, payload) => {
      published.push({ lectureId, payload });
    },
    now: () => NOW,
    ...over,
  };
  return { deps, published };
}

describe("handleLectureChat (ephemeral all-chat for typed + ASL messages)", () => {
  it("requires authentication and live lecture", async () => {
    const { deps } = makeDeps();
    assert.equal((await handleLectureChat({ user: null, lectureId: "L1", body: {} }, deps)).status, 401);

    const ended = makeDeps({ assertLectureAccess: async () => ({ status: "COMPLETED", actualStart: START }) });
    assert.equal(
      (await handleLectureChat({ user: STUDENT, lectureId: "L1", body: { clientMessageId: UUID, text: "hi" } }, ended.deps))
        .status,
      409,
    );
  });

  it("publishes typed student doubt without DB writes", async () => {
    const { deps, published } = makeDeps();
    const res = await handleLectureChat(
      {
        user: STUDENT,
        lectureId: "L1",
        body: { clientMessageId: UUID, text: "  Can you repeat step 2?  ", inputMode: "TEXT" },
      },
      deps,
    );
    assert.equal(res.status, 201);
    assert.equal(published.length, 1);
    assert.deepEqual(published[0].payload, {
      id: UUID,
      text: "Can you repeat step 2?",
      offsetMs: 65_000,
      authorName: "Riya",
      authorRole: "STUDENT",
      inputMode: "TEXT",
      sentAt: NOW.toISOString(),
    });
  });

  it("supports sign-caption style body with defaultInputMode=SIGN and teacher role", async () => {
    const { deps, published } = makeDeps();
    const res = await handleLectureChat(
      {
        user: TEACHER,
        lectureId: "L1",
        body: { clientSegmentId: UUID, text: "HELLO" },
        defaultInputMode: "SIGN",
      },
      deps,
    );
    assert.equal(res.status, 201);
    assert.equal(published[0].payload.inputMode, "SIGN");
    assert.equal(published[0].payload.authorRole, "TEACHER");
  });
});
