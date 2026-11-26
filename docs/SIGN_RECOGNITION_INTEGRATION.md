# Sign Recognition Integration Guide

Sign recognition is **not implemented** in Classroom Assistant. The live room only contains a
non-functional "Sign Recognition – Coming Soon" card and a clean boundary a future project can plug
into. This document describes that boundary.

## 1. The provider contract

`lib/recognition/types.ts` defines:

```ts
interface CaptionSourceProvider {
  id: string;
  source: "SPEECH" | "SIGN";
  start(ctx: RecognitionContext): Promise<void>;
  stop(): Promise<void>;
  onSegment(cb: (seg: { text: string; offsetMs: number; confidence?: number; isFinal: boolean }) => void): void;
}
```

`RecognitionContext` gives you `lectureId`, `lectureStartedAt`, `getOffsetMs()` (ms since the lecture
started, use it for `offsetMs`) and an optional `mediaStream` (for example a camera stream).

Implement the interface in your recognition project (MediaPipe, a model, etc.) with
`source: "SIGN"`. Emit text segments through `onSegment`. Only emit `isFinal: true` when the phrase is
complete. Do not send raw video anywhere.

## 2. Register it

In `lib/recognition/registry.ts`, at the `// FUTURE: register SignRecognitionProvider here` marker:

```ts
registerProvider({
  id: "sign-recognition",
  source: "SIGN",
  label: "Sign recognition",
  status: "active",
  create: () => new SignRecognitionProvider(),
});
```

## 3. Publish captions to the same pipeline

For every **final** segment, the teacher client must do exactly what the speech hook does:

1. Create `id = crypto.randomUUID()` (this is the `clientSegmentId`).
2. Publish to the Ably channel `lecture:${lectureId}`, message name `"caption"`:
   ```json
   { "id": "<uuid>", "text": "...", "offsetMs": 12345, "source": "SIGN", "isFinal": true, "sentAt": "<ISO>" }
   ```
3. Persist via `POST /api/lectures/[lectureId]/transcript`:
   ```json
   { "segments": [{ "clientSegmentId": "<uuid>", "text": "...", "offsetMs": 12345, "source": "SIGN", "isFinal": true }] }
   ```

Rules enforced by the server: teacher owner only, lecture must be LIVE, inserts are idempotent on
`(lectureId, clientSegmentId)`, interim segments are never stored. Because the Ably token only gives
the teacher publish rights, students cannot inject captions.

A convenient integration point is `useTeacherChannel(lectureId).publishCaption` plus a `fetch` to the
transcript endpoint (see `emitFinal` in `hooks/use-deepgram-transcription.ts`).

## 4. Where it renders

No student/teacher UI change is needed for display:

- `components/live/caption-display.tsx` renders every caption through `components/live/caption-line.tsx`.
- `CaptionLine` branches on `caption.source`. `"SIGN"` captions already render in a distinct slot
  (violet rail, "Sign" label with hand icon). Style that slot there if you want a different look.
- Student view (`useCaptionStream`) accepts both sources; history/transcript pages persist `source`.
- Replace `components/live/sign-recognition-placeholder.tsx` with your own control panel (camera
  permission, start/stop) when the feature is real.

## 5. Guardrails

- Never display guesses as captions. Only publish segments your provider considers final.
- Keep recognition on the teacher's device. Students only receive text.
- Do not store audio or video.
