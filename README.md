# Fair Haul

What truck drivers really take home: verified settlement statements, ranked carriers nationwide and by state.

## What works today

- **Driver signup**: phone code (Twilio Verify), then a CDL photo read for printed text only (name, class A, expiration, state). No face matching, no biometric data. The photo is never saved.
- **Settlement upload**: photo, screenshot or PDF. AI reads carrier, USDOT, pay week, pay type, miles and pay. Driver confirms or fixes it, then answers three tap questions.
- **Automatic checks**: name on statement must match the CDL, gross − deductions = net, miles × rate = mileage pay, duplicate files and duplicate weeks blocked, FMCSA authority check, edited numbers and signs of document editing sent to review, burst holds for sudden waves of uploads from new accounts, many signups from one network flagged.
- **Payoff screen**: the driver's take-home against drivers like them (same state, equipment and pay type, widening to nationwide when there isn't enough data).
- **Rankings**: nationwide by default, filter by state and equipment, sort by overall, take-home, home time or pay accuracy. Rolling 8 weeks. A carrier needs 8+ statements from 4+ drivers. Each driver counts once. States without enough data are greyed out.
- **Carrier pages**: national and state rank, category ranks, pay ranges by driver type (hidden under 4 drivers, and locked until the visitor uploads a statement).
- **Review queue** at `/admin` for the owner.

Not built yet (on purpose, see the plan): carrier logins and DOT claims, hiring ads, the native app, voice notes, carrier template fingerprints (needs real data first).

## Privacy rules built into the code

- No CDL number, CDL photo or settlement file is ever stored. Only the numbers read from a statement and a hash of the file (to catch duplicates).
- IP addresses are stored only as salted hashes.
- Public numbers are medians and ranges rounded to $5, never one driver's pay.

## Run it locally

Needs Node 20+ and Postgres.

```bash
cp .env.example .env.local     # then fill in values (dev mode works without API keys)
npm install
npm run db:migrate
npm run seed                   # demo carriers (fake USDOT numbers starting at 900000001)
npm run dev                    # http://localhost:3000
npm test                       # ranking and check logic tests
```

With `FAIRHAUL_DEV_MODE=1` and no keys, the phone code is shown on screen and the AI readers return sample results so you can click through everything.

## Deploy on Railway

1. Push this repo to GitHub, then in Railway: **New Project → Deploy from GitHub repo**.
2. Add a **Postgres** database to the project. Railway sets `DATABASE_URL` for you (reference it from the web service's variables).
3. Set the variables from `.env.example` on the web service. In production:
   - `FAIRHAUL_DEV_MODE` must be unset or `0`.
   - `SESSION_SECRET`: a long random string (`openssl rand -hex 32`).
   - `ADMIN_PASSWORD`: strong password for `/admin`.
   - `ANTHROPIC_API_KEY` and `TWILIO_*` are required. The FMCSA carrier check uses the public DOT open-data portal and needs no key (`FMCSA_WEBKEY` and `FMCSA_SOCRATA_APP_TOKEN` are optional).
4. Build command `npm run build`, start command `npm run start` (checks settings, applies database migrations, then starts). Pushes to `main` deploy automatically.
5. Do **not** run `npm run seed` in production. If demo data ever gets in, `npm run seed:clear` removes it.

## Before launch (not code)

Form the LLC and set its exact name, contact emails and domain in `src/lib/legal.ts` (the Privacy, Terms and Disputes pages read from it). Trademark clearance for "Fair Haul". The legal pages are self-written, not lawyer-reviewed; the CDL step collects no biometrics by design (Illinois BIPA), keep it that way.

Deploys: Railway builds every push to `main` automatically.
