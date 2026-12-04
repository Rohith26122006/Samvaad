# Sign recognition integration

## Implemented
- Provider `asl-mediapipe` (`lib/recognition/sign-provider.ts`, source `SIGN`), registered in `lib/recognition/registry.ts`.
- Pipeline: webcam -> MediaPipe Hand Landmarker -> normalized landmark features -> TF.js classifier -> smoothing -> word builder.
- Publishing: the client POSTs recognized TEXT to `POST /api/lectures/[lectureId]/sign-caption`; the server persists a
  `TranscriptSegment` (`source: SIGN`, `authorId`) and publishes to Ably `lecture:${lectureId}` as a `caption` message
  `{ id, text, offsetMs, source: "SIGN", isFinal: true, sentAt, author }` (`author` is optional and new).
- Captions from speech and sign share the channel, dedupe by `id`, and land in the same transcript and TXT download.
- Training tool for teachers at `/tools/sign-trainer`. Details: `docs/ASL_RECOGNITION.md`.

## Not implemented (future extensions)
- Dynamic (moving) signs: sequence model over a sliding window of feature vectors.
- Two-way ASL grammar / sentence-level translation, and sign-to-speech for hearing students.
- Facial expression and non-manual markers.
- Per-user personalization of the model and server-side shared model hosting.

## Contract notes for other parts
- Teacher speech route `POST /api/lectures/[lectureId]/transcript` is unchanged and still teacher-only.
- Students stay subscribe-only on Ably; the Ably token route needs no change.
- Anything rendering captions should show `author` when `source === "SIGN"`.
