# Part 1 (Foundation): setup

```bash
npm install
cp .env.example .env.local      # fill in the values
cp .env.local .env              # Prisma CLI reads .env, not .env.local
npx prisma migrate dev --name init
npm run dev
```

## .env.local
- NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY / CLERK_SECRET_KEY: Clerk dashboard -> API keys
- DATABASE_URL: Neon pooled connection string (host contains `-pooler`)
- DIRECT_URL: Neon direct connection string (no `-pooler`)
- DEEPGRAM_API_KEY, ABLY_API_KEY: used by Part 3

## Notes
- `npm run db:seed` works once Part 4's `prisma/seed.ts` is merged.
- `tsx`-based seed is configured under `package.json#prisma.seed` (deprecated in Prisma 7, fine in Prisma 6).
- Until Parts 2-4 are merged, dashboard routes 404 and nav links to unbuilt pages 404. That is expected.
