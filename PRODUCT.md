# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(A phone app is planned after the website; it is not built yet.)

## Users

- **Primary (inferred, not yet confirmed by the owner):** CDL company drivers (mostly OTR, mostly CDL-A) who want to know which carriers really pay, and how their own take-home compares to drivers like them. Owner-operators are welcome but secondary.
- **Device (inferred, not yet confirmed):** mostly a phone, often in the truck: one hand, glare, spotty signal, short sessions between loads. Desktop matters for carriers and for browsing the rankings.
- **Secondary:** carriers (recruiters and owners) who will claim their USDOT profile and buy ranked hiring ads. Carrier accounts are not built yet.

## Product Purpose

FAIR HAUL is a "Glassdoor for trucking pay." Drivers upload their weekly settlement statements, the site reads the real take-home after every deduction, and carriers are ranked by verified pay, pay accuracy and home time. Success means drivers trust the numbers enough to upload every week, and carriers want their rank badly enough to advertise it.

## Positioning

Rankings come only from real settlement statements by verified drivers, never from self-reported salaries or job ads. Every driver counts once, carriers need 8+ statements from 4+ drivers to rank, and ads never change rank.

## Operating Context

- Sign-up: phone code, then a CDL photo (read for name, class, state and expiration only; no face matching; the photo is deleted), then the driver picks their equipment.
- Upload: snap or upload a settlement (PDF, photo or screenshot); AI reads it; the driver confirms or fixes it; then answers five quick taps (pay as promised, home time, detention, layovers, equipment); then sees how their pay compares.
- Give-to-get: signing up unlocks the rankings; uploading one statement unlocks carrier take-home pay.
- Owner review queue at /admin for flagged statements.
- Marketing: weekly positive-only Top 10 posts on Instagram tagging carriers (template is later work).

## Capabilities and Constraints

- Stack in place: Next.js 15, Tailwind v4, Drizzle and Postgres, deployed on Railway from the `main` branch.
- Equipment types: DRY VAN, REEFER, FLATBED, BOX TRUCK, AUTO TRANSPORT, OTHER (labels in caps; never "car hauler").
- Logged-out visitors see no carrier names or pay, not even hidden in the page. State pay on the map is blurred until sign-up.
- Industry pay figures (ATA, BLS, ATRI, with sources) are shown until 10 verified drivers have uploaded.
- Money is rounded to $5; medians and ranges only; pay-type groups under 4 drivers stay hidden.
- Privacy: the CDL photo, CDL number and settlement file are never stored, only the extracted numbers and a file hash.
- Not built yet: carrier logins and profiles, hiring ads, the phone app, bank-match verification, and final legal pages (they're drafts pending a lawyer).

## Brand Commitments

- Name always written in caps: **FAIR HAUL**. Logo: FH monogram, where the F and H share one stem and an orange crossbar joins them (white letters on a midnight-navy tile, orange crossbar). Chosen by the owner.
- Must feel extremely trustworthy.
- Colors chosen by the owner ("Safety orange", Nov 27, 2026): midnight navy, steel blue and safety orange. Replaced the earlier graphite, mist blue and coral.
- Normal sentence case in headings and body copy; caps only for the name and equipment labels.
- The owner's own company is never promoted or advertised on the site (it can still be reviewed if its drivers upload), and ownership is disclosed.

## Evidence on Hand

- No real driver statements in production yet. Local and test environments use clearly fake demo carriers (USDOT 900000001+).
- No testimonials, press, customer logos or partner carriers exist. Never invent them, or any pay figures beyond the sourced industry numbers in `src/lib/industry.ts`.

## Product Principles

1. Real money, verified: every number traces back to a real settlement from a verified driver.
2. Thirty seconds or it doesn't happen: every driver flow must be doable on a phone in the cab, with the least typing possible.
3. Drivers stay anonymous; carriers see only totals.
4. Ads buy attention, never rank.
5. Positive by default in public: celebrate the best payers instead of shaming the worst.

## Accessibility & Inclusion

- Large tap targets (44px or more) and 16px+ inputs for phone use in the cab.
- Text contrast at 4.5:1 or better; white text on orange fails, so orange buttons use navy text.
- Respect reduced-motion settings.
