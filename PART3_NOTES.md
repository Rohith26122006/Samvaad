# Part 3 – Live Classroom (Deepgram + Ably + sign-recognition boundary)

Copy the folders in this zip into the project root (merge with the other parts; paths already match the contract).

## npm packages
ably (v2), zod, framer-motion, lucide-react, @prisma/client, next, react, clsx + tailwind-merge (via lib/utils from Part 1), server-only (if the build asks for it).
@deepgram/sdk is NOT used by this part (token grant is a plain server-side fetch).

## Env vars
DEEPGRAM_API_KEY (server only), ABLY_API_KEY (server only)

## Assumptions
- Part 1 exports cn from @/lib/utils, getCurrentUser/requireRole from @/lib/auth, assertLectureAccess from @/lib/authz (throws "FORBIDDEN"/"NOT_FOUND").
- Part 2 startLecture/endLecture are server actions that throw on failure.
- Part 4 exports recordJoin/recordHeartbeat and getTranscript.
- Deepgram API key must be allowed to call POST /v1/auth/grant.
- Ably: enable history/persistence on the lecture:* namespace if you want rewind beyond ~2 minutes.

## Fixes made in the final review pass
1. Transcript persistence: retry timer handle was never cleared, so after one failed save later segments were never saved.
2. new Response(null,{status:0}) throws RangeError on network failure; replaced with plain status tracking.
3. CaptionSettings re-focused the close button on every parent re-render (each new caption); effect now depends only on open.
4. TriangleAlert -> AlertTriangle (works on older lucide versions).
5. Caption preferences: localStorage write moved out of the state updater into an effect.
6. presence.subscribe() promise now has a catch.
