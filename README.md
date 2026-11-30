# Fair Haul

What truck drivers really take home: verified settlement statements, ranked carriers nationwide and by state.

## What works today

- **Driver signup**: phone code (Twilio Verify), then a CDL photo read for printed text only (name, class, expiration, state). Class A and Class B are accepted however the state prints the class (Kentucky "DA", Wisconsin "ABCD", "AM" with a motorcycle class); the rule is `commercialClass` in `src/lib/checks.ts`, and a commercial card turned away over its class leaves one line in the server log (a few letters of the class text and the state, nothing else). No face matching, no biometric data. The photo is never saved.
- **Settlement upload**: photo, screenshot or PDF. AI reads carrier, USDOT, pay week, pay type, miles and pay. Driver confirms or fixes it, then answers three tap questions.
- **Finding the carrier**: a statement is matched by the USDOT number printed on it, else its MC number, else a name already on the site. When none of that works (or the driver taps Fix something), the driver searches by name, MC number or USDOT number and picks the carrier from a list: carriers already on the site first, then FMCSA's Company Census File, biggest active fleets first. Rules and tests: `src/lib/carrier-search.ts`; lookups: `src/lib/fmcsa.ts`; the search the page calls: `GET /api/carriers/search?q=` (signed-in drivers only, 20 a minute each). End-to-end check: `scripts/qa/carriers.py`.
- **Automatic checks**: name on statement must match the CDL, gross − deductions = net, miles × rate = mileage pay, duplicate files and duplicate weeks blocked, FMCSA authority check, edited numbers and signs of document editing sent to review, burst holds for sudden waves of uploads from new accounts, many signups from one network flagged.
- **Payoff screen**: the driver's take-home against drivers like them (same state, equipment and pay type, widening to nationwide when there isn't enough data).
- **Rankings**: nationwide by default, filter by state and equipment, sort by overall, take-home, home time or pay accuracy. Rolling 4 weeks. A carrier needs 4+ statements from 2+ drivers. Each driver counts once. States without enough data are greyed out.
- **Carrier pages**: national and state rank, category ranks, pay ranges by driver type (hidden under 4 drivers, and locked until the visitor uploads a statement).
- **Review queue** at `/admin` for the owner.
- **Numbers** at `/admin/numbers` for the owner: visits, each sign-up step, where visits came from, day by day. Last 7 or 28 days.

Not built yet (on purpose, see the plan): carrier logins and DOT claims, hiring ads, the native app, voice notes, carrier template fingerprints (needs real data first).

## Privacy rules built into the code

- No CDL number, CDL photo or settlement file is ever stored. Only the numbers read from a statement and a hash of the file (to catch duplicates).
- IP addresses are stored only as salted hashes.
- Public numbers are medians and ranges rounded to $5, never one driver's pay.
- Visits are counted on our own server as daily totals. No outside analytics, no tracking cookie, no IP address, no per-visitor row.

## Visit and sign-up counting

Built in, first-party. `components/visit-tracker.tsx` sends one count per browser tab to `/api/visit`, which adds one to a row in
`visit_days` keyed by day (Central Time), source, detail and landing page. A new account keeps the same three labels.

| What is counted | Where it comes from |
|---|---|
| `visit_started` | First page a browser tab opens. Split into not-signed-in visits and signed-in drivers coming back. |
| `signup_viewed` | That tab opens `/signup` (once per tab). |
| Code requested | `startPhone`, only for a phone number with no account yet. |
| New account | A `drivers` row (phone verified), with `source`, `campaign`, `landing`. |
| CDL verified, first and second statement | Read from `drivers` and `statements` for accounts created in the window. |

Where a visit came from, most reliable signal first: `utm_source` (+ `utm_campaign`), then `?ref=name` or `?ref=name.detail`,
then the referring site, then the Instagram / Facebook / TikTok in-app browser, then a click id, else `direct`.
Labels are lowercase letters, digits, dots, dashes and underscores, 40 characters at most; anything shaped like an email address
or a phone number is refused. The invite and share buttons tag their links `?ref=invite` and `?ref=share`.

Left out: bots, demo accounts, `/admin` pages, and the owner's visits on a browser logged in to `/admin`.
Rules and their tests: `src/lib/visit-source.ts`, `src/lib/visit-rules.ts`. End-to-end check: `scripts/qa/visits.py`.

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
   - `ANTHROPIC_API_KEY` and `TWILIO_*` are required. The FMCSA carrier check uses the public DOT open-data portal and needs no key (`FMCSA_WEBKEY` and `FMCSA_SOCRATA_APP_TOKEN` are optional; the token raises the shared request allowance, worth adding once drivers search for carriers every day). `FMCSA_CENSUS_URL` points the lookups at a stand-in file and is only for the local checks; never set it on a live server.
4. Build command `npm run build`, start command `npm run start` (checks settings, applies database migrations, then starts). Pushes to `main` deploy automatically.
5. Do **not** run `npm run seed` in production. If demo data ever gets in, `npm run seed:clear` removes it.

## Before launch (not code)

The site lives at fairhaul.net (bought at Hostinger; DNS records point at Railway). For now the site is operated by PAGNALI INC, a company of the owner's that is not the carrier (`LEGAL_ENTITY` in `src/lib/legal.ts`). If Fair Haul LLC is formed, set `LEGAL_ENTITY` to its exact name and redo the Twilio compliance profile under it. Mail goes to hello@ and disputes@fairhaul.net (the Privacy, Terms and Disputes pages read from it). Trademark clearance for "Fair Haul". The legal pages are self-written, not lawyer-reviewed; the CDL step collects no biometrics by design (Illinois BIPA), keep it that way.

Deploys: Railway builds every push to `main` automatically.
