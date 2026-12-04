# Classroom Assistant

An accessibility-first classroom web app. A teacher speaks, students read **live captions** in real time.
Every lecture is saved as a searchable transcript, attendance is tracked automatically, and students earn XP,
streaks and badges for showing up.

## Features

- **Live captions**: teacher microphone -> Deepgram (nova-3) -> Ably -> every student's screen
- **Roles**: teacher and student dashboards (Clerk auth, role chosen at onboarding)
- **Classrooms and lectures**: join codes, scheduling, start / end / cancel
- **Transcripts**: timestamped, searchable (with highlighted matches), downloadable as TXT
- **Attendance**: heartbeat-based presence tracking, 70% threshold
- **Gamification**: XP, 5 levels, streaks, 4 badges
- **Accessibility**: high-contrast dark theme, keyboard friendly, ARIA labels, captions always prioritised over decoration

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 · shadcn/ui · Framer Motion ·
lucide-react · Clerk (`@clerk/nextjs` v6) · Prisma 6 + PostgreSQL (Neon) · zod · Ably v2 · Deepgram (`@deepgram/sdk`, server side only)

## Setup

```bash
npm install
cp .env.example .env     # fill in the values (see below)
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk publishable key |
| `CLERK_SECRET_KEY` | Clerk secret key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | `/onboarding` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | `/onboarding` |
| `DATABASE_URL` | Neon **pooled** connection string |
| `DIRECT_URL` | Neon **direct** (non-pooled) connection string, used by migrations |
| `DEEPGRAM_API_KEY` | Server-side only; used to mint 60s temporary tokens |
| `ABLY_API_KEY` | Server-side only; used to mint Ably token requests |

### Account setup

1. **Clerk**: create an application, enable Email (and any social providers you like), copy the publishable and
   secret keys. Set the sign-in/sign-up URLs as listed above.
2. **Neon**: create a project and database. Copy the *pooled* string into `DATABASE_URL` and the *direct* string
   into `DIRECT_URL`.
3. **Deepgram**: create an API key with permission to create temporary keys/tokens. Put it in `DEEPGRAM_API_KEY`.
4. **Ably**: create an app, copy a root API key (or one with publish, subscribe and presence capabilities) into `ABLY_API_KEY`.

### Database commands (order matters)

```bash
npx prisma migrate dev --name init   # 1. create the tables
npx prisma db seed                   # 2. then seed the badges (idempotent, safe to re-run)
```

`prisma db seed` requires this in `package.json`:

```json
"prisma": { "seed": "tsx prisma/seed.ts" }
```

## Demo end-to-end

1. Open two browser profiles (or one normal + one incognito).
2. **Teacher**: sign up, choose *Teacher* at onboarding, create a classroom, copy its join code, schedule a lecture.
3. **Student**: sign up, choose *Student*, join the classroom with the code.
4. **Teacher**: go to *Live*, open the lecture, press **Start** and allow microphone access. Start speaking.
5. **Student**: go to *Live*; captions appear in real time. Stay for at least 70% of the lecture.
6. **Teacher**: press **End lecture**. Attendance, XP, streaks and badges are computed automatically.
7. **Student**: check *History* (search and download the transcript) and *Achievements* (XP, level, badges).
   **Teacher**: check *History* and *Attendance*.

## Architecture overview

```
Browser (teacher) --mic--> Deepgram WebSocket (temp token from /api/deepgram/token)
        |                         |
        |  final segments         v
        +--> Ably channel `lecture:{id}` --"caption"/"status"--> Browser (students)
        |
        +--> POST /api/lectures/{id}/transcript  (idempotent via clientSegmentId) --> PostgreSQL

Students --heartbeat--> POST /api/lectures/{id}/presence --> attendance service --> PostgreSQL
Teacher ends lecture --> endLecture() --> finalizeLecture() --> attendance %, XP, streaks, badges
```

- **Services** (`lib/services/*`) are server-only and hold all business logic.
- **Authorization** is centralised in `lib/authz.ts` and enforced in every page, action and API route.
- **Gamification** lives in `lib/services/gamification.ts` plus config in `lib/gamification/config.ts`.

### Attendance and gamification rules

- Presence = sum of heartbeat intervals (each capped at 30 s so disconnects are never credited).
- `attendancePercentage = secondsPresent / (actualEnd - actualStart)`, stored as a fraction 0 to 1.
- Attended when `>= 0.7`. Attending awards **+20 XP**.
- Levels: Beginner 0, Explorer 100, Scholar 300, Expert 600, Master 1000 XP.
- Streaks are recomputed from scratch on each finalize: COMPLETED lectures across all enrolled classrooms,
  scheduled after the student joined, ordered by `scheduledStart`. Attended = +1, missed = reset to 0.
  Cancelled lectures are ignored.
- Badges: First Steps (1 lecture), Consistent Learner (5 in a row), Dedicated Scholar (20 lectures),
  Perfect Week (every lecture in a calendar week attended, minimum 2; weeks are Monday-start, UTC, and a week with
  lectures still pending is not evaluated).
- `finalizeLecture` is idempotent (`Lecture.finalizedAt` is claimed atomically inside a transaction), and XP rows
  are protected by a unique constraint.

## Security notes

- The permanent Deepgram key and Ably key never reach the browser; only short-lived tokens are issued.
- Ably tokens are scoped per lecture: teachers get publish + subscribe + presence, enrolled students get
  subscribe + presence only.
- XP, streaks and attendance are written only by server-side services, never from client input.
- Every lecture/transcript/download route calls `assertLectureAccess`; students only see lectures of
  classrooms they belong to, teachers only their own.
- Transcript writes are idempotent (`@@unique([lectureId, clientSegmentId])`).
- Inputs are validated with zod; secrets belong in `.env` (never commit it).

## Sign recognition (ASL)

See [`docs/ASL_RECOGNITION.md`](docs/ASL_RECOGNITION.md) and [`docs/SIGN_RECOGNITION_INTEGRATION.md`](docs/SIGN_RECOGNITION_INTEGRATION.md) for the live ASL sign-recognition module.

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
