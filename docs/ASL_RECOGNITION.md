# ASL recognition (MediaPipe + a small classifier we train)

Scope: **American Sign Language fingerspelling (A-Z) and a small set of static word signs.**
This is not a full ASL translator. Moving (dynamic) signs (including natural motion for J and Z), ASL grammar, and facial expression are not recognized — train J and Z using a consistent static end/hold pose if you include them.

## How it works

```
webcam (stays in the browser)
  -> MediaPipe Hand Landmarker (wasm, numHands 2, runs on-device)
  -> HandFrame { 0, 1 or 2 hands: 21 landmarks + handedness }
  -> toFeatureVector()        131 numbers: wrist-relative, scaled by hand size,
                              left hands mirrored, 2 fixed hand slots + presence flags
                              + wrist-to-wrist offset
  -> TF.js classifier (Dense128 -> Dropout -> Dense64 -> softmax)   /models/asl/*
  -> StablePredictor          confidence >= 0.8 for 12 frames, then LOCK until NOTHING
  -> WordBuilder              letters -> word; SPACE / 1.5 s pause / Send commits; word signs commit at once
  -> POST /api/lectures/[id]/sign-caption   (TEXT ONLY)
  -> server stores TranscriptSegment { source: SIGN, authorId } and publishes to Ably `lecture:<id>` ("caption")
  -> every screen shows the caption with a "Sign" tag and the author's name
```

Key files: `lib/sign/*` (framework-free core, unit-tested), `hooks/use-hand-landmarker.ts`,
`hooks/use-sign-recognition.ts`, `components/sign/SignPanel.tsx`, `app/tools/sign-trainer`.

Class list and word signs: `lib/sign/vocabulary.ts`.
Changing the class list changes the model output size: re-record/re-import, re-train and re-deploy.

## Who can sign, and when
The teacher of the classroom or any enrolled student, only while the lecture is LIVE. Enforced by the API route
(401 signed out, 403 not allowed, 404 unknown lecture, 409 not LIVE, 422 bad text, 429 rate limit of 5 requests / 3 s per user).
Students remain subscribe-only on Ably; publishing happens server-side.

## One-time setup
```bash
npm install
npm run setup:mediapipe      # copies the wasm runtime and downloads hand_landmarker.task into public/mediapipe/
npx prisma migrate deploy    # (or: npx prisma migrate dev --name add_segment_author)
```
`hand_landmarker.task` comes from
`https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`.
If you deploy from git, either commit `public/mediapipe/` or run `npm run setup:mediapipe` in your build step.

## Collect or import data (teacher account, `/tools/sign-trainer`)

### Option A: Import an ASL image dataset folder (e.g., Kaggle ASL Alphabet)
1. Download and unzip an ASL alphabet dataset structured with class subfolders (e.g., `A/`..`Z/`, `space/`, `nothing/`). Unrecognized folders such as `del/` are skipped automatically.
2. Open `/tools/sign-trainer` and click **Import image folder**, then select the unzipped root folder.
3. MediaPipe extracts landmark vectors directly in your browser (up to 250 images per class by default) and merges them into your dataset.
4. Optionally record extra webcam samples for the 10 starter classroom word signs (`YES`, `NO`, `HELP`, etc.) and live `NOTHING` frames.

### Option B: Record directly via webcam
1. Start the camera (allow permission). The skeleton overlay must follow your hands.
2. Pick a class, hold the sign, press **Record**, vary your hand position slightly, press **Stop**.
3. Record **NOTHING** as well: hands down, and hands moving between signs.
4. Aim for **200+ samples per class (never below 100)**, NOTHING 300+. Use at least 3 different signers, include left- and
   right-handed people, and vary distance, angle and lighting.
5. Friends can record separately: **Export dataset** (JSON), then **Import JSON** on one machine.
Samples are also kept in this browser's IndexedDB; Export is your real backup.

## Train and deploy
1. **Train** (default 40 epochs, 80/20 split, light augmentation). Read the validation accuracy, the per-class table and the 5 worst confusions; re-record weak classes.
2. **Test live** on the camera before saving.
3. **Download model files** -> `model.json`, `model.weights.bin`, `meta.json`.
4. Put them in `public/models/asl/` and redeploy. Without them the UI says "Model not trained yet" and nothing is ever emitted.

## Accuracy expectations and limitations
- The validation split comes from the same dataset/recording sessions, so it is optimistic. Adding ~50 webcam samples per class on top of an imported dataset helps calibrate to real classroom cameras and lighting.
- Static signs only. Moving signs cannot be recognized cleanly and are not faked.
- Needs a clear view of the hand: lighting, background, distance and camera angle all matter; fast motion blurs landmarks.
- No facial expression, mouthing or ASL grammar. Output is letters/words, not translated sentences.
- Doubled letters need a short relaxed hand (NOTHING) between them, because a held sign is locked to avoid repeats.

## Privacy
Video never leaves the browser: no frames or dataset images are uploaded, stored or sent. MediaPipe and the model run locally and are served
from this site (no third-party CDN at runtime). Only the recognized text, the author's name and a timestamp are shared.
The camera shows a "Camera active" indicator and all tracks are stopped on Stop and on leaving the page.

## Extension point: dynamic signs
Keep `toFeatureVector` per frame, buffer the last ~30 vectors in a sliding window and feed the window to a sequence model
(1D-CNN or GRU) in `lib/sign/model.ts`. Add the moving signs as classes in `vocabulary.ts`, record them as short clips in the trainer,
and add them to the engine at the `StablePredictor` step (accept on window-level confidence). Nothing else in the pipeline changes.
