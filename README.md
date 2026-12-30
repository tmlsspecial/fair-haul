# FAIR HAUL

fairhaul.net. The driver pay rankings that used to live here were taken down on Dec 29, 2026 (owner's decision).
The site is being rebuilt as a paid trucking school. Until that is designed and built, the site is one holding page.

## What is here now

- **Holding page** at `/`. Every address of the old site forwards to it (`OLD_PATHS` in `next.config.ts`).
- **Visit counting**, first-party: `components/visit-tracker.tsx` sends one count per browser tab to `/api/visit`,
  which adds one to a daily total in `visit_days` (day, how the visit arrived, kind of landing page). No outside
  analytics, no tracking cookie, no IP address, nothing per visitor. Tag any link with `?ref=name` or
  `?ref=name.detail`. Rules and tests: `src/lib/visit-source.ts`, `src/lib/visit-rules.ts`. Nothing shows the
  totals right now; the owner page that did was part of the old site.
- **Login plumbing, not used by any page yet**: encrypted session cookie (`src/lib/session.ts`) and phone codes
  through Twilio Verify (`src/lib/otp.ts`).
- **Status check** at `/api/health`.

## The old pay site

All of it is in git: the tag `old-pay-site` is the last commit that had it, and the branches `saved/*` hold its
earlier looks.

The live database still has the old site's tables (`src/db/schema.ts` still describes them, and `src/lib/visits.ts`
still reads `drivers` in a report nothing calls). Dropping them deletes the drivers' accounts and pay figures for
good, so it waits for the owner's explicit go-ahead; it is a new migration, and deploying it is what deletes.

## Run it locally

Needs Node 20+. A database is only needed for visit counting and the status check; the holding page shows without one.

```bash
cp .env.example .env.local
npm install
npm run build
npx next start -p 3000         # skips the migration step that `npm run start` runs first
npm test
```

## Deploy

Railway builds every push to `main` and runs `npm run start` (checks settings, applies database migrations, starts).
The `fair-haul-preview` service follows the `redesign-v2` branch and shares the same database.
