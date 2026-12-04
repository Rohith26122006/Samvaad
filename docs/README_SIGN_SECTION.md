## Sign recognition (ASL)

Teachers and enrolled students can sign in front of their webcam during a LIVE lecture; recognized ASL fingerspelling and
selected static signs appear as captions on everyone's screen. Video never leaves the browser; only text is shared.

```bash
npm install
npm run setup:mediapipe            # one time: wasm + hand_landmarker.task -> public/mediapipe/
npx prisma migrate deploy          # applies add_segment_author
npm run test:sign                  # unit tests for the recognition core
```

1. Sign in as a teacher and open `/tools/sign-trainer` (sidebar: "Sign trainer").
2. Import an ASL image dataset folder and/or record 200+ samples per class (plus NOTHING). Train, test live, download the model files.
3. Copy `model.json`, `model.weights.bin` and `meta.json` into `public/models/asl/` and redeploy.

Until a model is deployed the Sign panel shows "Model not trained yet" and no sign captions are produced.
See `docs/ASL_RECOGNITION.md` for details and limitations.
