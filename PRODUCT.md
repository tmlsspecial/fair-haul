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

Rankings come only from real settlement statements by verified drivers, never from self-reported salaries or job ads. Every driver counts once, carriers need 4+ statements from 2+ drivers in the last 4 weeks to rank, and ads never change rank.

## Operating Context

- Sign-up: phone code, then a CDL photo (read for name, class, state and expiration only; no face matching; the photo is deleted), then the driver picks their equipment. Class A and Class B holders are let in, however their state prints the class (Kentucky prints "DA"). When no class is found the driver is told we could not read it, never that they hold the wrong class.
- Upload: snap or upload a settlement (PDF, photo or screenshot); AI reads it; the driver confirms or fixes it; then answers five quick taps (pay as promised, home time, detention, layovers, equipment); then sees how their pay compares.
- Give-to-get: signing up unlocks the rankings; uploading one statement unlocks carrier take-home pay.
- When a statement doesn't give us the carrier, the driver finds it by name, MC number or USDOT number and picks it from a list (decided Nov 29, 2026, after the owner's own test: a statement with no company name on it offered only a USDOT box). A carrier is always confirmed by its name on screen, never by a typed number alone, except while FMCSA can't be reached: then a typed USDOT number is taken and the statement is held for review.
- Owner review queue at /admin for flagged statements.
- Marketing: weekly positive-only Top 10 posts on Instagram tagging carriers (template is later work).

## Capabilities and Constraints

- Stack in place: Next.js 15, Tailwind v4, Drizzle and Postgres, deployed on Railway from the `main` branch.
- Equipment types: DRY VAN, REEFER, FLATBED, BOX TRUCK, AUTO TRANSPORT, OTHER (labels in caps; never "car hauler").
- Logged-out visitors see no carrier names or pay, not even hidden in the page. State pay on the map is blurred until sign-up. When no carrier is ranked yet, the locked views say so instead of showing redacted rows.
- Industry pay figures (ATA, BLS, ATRI, with sources) were to be shown until 10 verified drivers have uploaded. The current home page (Mix 2) does not show that section; the component is still in `src/components/pay-snapshot.tsx`. Open question for the owner.
- Money is rounded to $5; medians and ranges only; pay-type groups under 4 drivers stay hidden.
- Decided Nov 28, 2026: the ranking window is 4 weeks (was 8), and a carrier ranks with 4 statements (was 8) from 2 drivers (was 4). The 4-driver rule for pay-type groups did not change. With only 2 drivers reporting at a small carrier, the carrier may work out who uploaded; the privacy page says so. The FAQ still answers a flat "No" to "Will my carrier find out I uploaded?" (owner's call, Nov 28). Ranks can now rest on very little data (two drivers, two weeks each), so they move more and are easier to plant. Open question for the owner: mark carriers under 4 drivers as early (no dollar figure, not eligible for the public Top 10), or keep 4 drivers for small fleets.
- Also decided Nov 28, 2026, not built yet: carrier pages become public with pay, rank and ratings still locked; carriers may invite their own drivers, with a visible label on those uploads.
- Privacy: the CDL photo, CDL number and settlement file are never stored, only the extracted numbers and a file hash.
- Added Nov 29, 2026: visit and sign-up counting, built in. The owner sees it at `/admin/numbers`. It stores daily totals only (day, how the visit arrived, kind of landing page): no outside analytics service, no tracking cookie, no IP address, nothing per visitor. A new account keeps its arrival label. Tag any link with `?ref=name` or `?ref=name.detail`. How it works is in the README.
- Decided Nov 29, 2026 (owner, "for now"): FAIR HAUL is operated by PAGNALI INC, another company of the owner's, because the texting account's business profile was filed under it. PAGNALI INC is not the trucking carrier; that is PAGNALI TRANS INC, and the two share an owner. The Terms and the Privacy Policy (Section 6) say so, and Section 6 carries a plain note for PAGNALI TRANS INC's own drivers. If a carrier itself ever ran the site, `RUN_BY_CARRIER` in `src/lib/legal.ts` switches the legal pages, one FAQ answer, the home privacy line and the sign-up note to wording that stays true. A company of its own (Fair Haul LLC) may replace PAGNALI INC later: put its registered name in `LEGAL_ENTITY`, and redo the texting account's profile under it.
- Decided Nov 30, 2026 (owner): a star program for the first 1,000 verified drivers, so that uploading every week and bringing other drivers in is worth a driver's while. 2 stars for a statement (pay weeks from the last 4 weeks only), 1 star for an invite, items from 10 stars, everything on the website, the shipping address asked for only at checkout. The owner picked 12 items from 20 ideas and priced them himself: 10 stars (tire thumper, tire gauge, work gloves, pin puller), 15 (hi-vis vest, FAIR HAUL hat, E-track straps, ratchet straps), 20 (headlamp, seat cushion, Founding Driver hoodie), 30 (Bluetooth headset). He asked for a picture on every item; they are drawings of the kind of item until there are photos of the real ones. Stars never depend on what a statement or a rating says, and the site says so wherever stars are explained. It ships switched off; the owner turns the program on, and separately opens the store when he has the items. He packs and ships the orders himself. Rules are in the README.
- Not built yet: carrier logins and profiles, hiring ads, the phone app, bank-match verification.
- Legal pages (Privacy, Terms, Carrier disputes) are written in-house and not lawyer-reviewed (owner's decision). The site address is fairhaul.net (bought Nov 29, 2026 at Hostinger; DNS points at Railway; `www` forwards to the plain name). Mail goes to two Hostinger mailboxes, hello@fairhaul.net (everything, privacy requests included) and disputes@fairhaul.net.

## Brand Commitments

- Name always written in caps: **FAIR HAUL**. Logo: FH monogram, where the F and H share one stem and a crossbar joins them. In the current look it is an off-white tile with black letters and a green crossbar (the header, the browser tab icon and the phone home-screen icon all use it). Chosen by the owner.
- Must feel extremely trustworthy. Professional, clean, not "AI-built".
- Look chosen by the owner (Nov 27, 2026): **"Mix 2 · Paper at night"**. Three colors: asphalt black `#0b0d0c`, off-white `#f3f5f2`, highway-sign green `#0b6e3e`. Every other shade is a mix of those three; red is only for real errors. Type: Hanken Grotesk for everything, DM Mono for settlement-style figures and small data labels.
- Motifs: the settlement statement as a sheet of paper on the asphalt; highway signs (green field, off-white inset border) for primary buttons, the rankings board, mile markers and picked answers.
- Three details are deliberate and design detectors flag them anyway; leave them as they are: the green NET PAY plate sitting on the settlement paper ("card inside card"), the EXIT tab on top of the rankings sign ("side tab"), and the camera-frame corner marks on the CDL photo step ("border on rounded").
- Earlier looks are saved on the branches `saved/v1-safety-orange` (midnight navy, steel blue, safety orange), `saved/v2-cool` and `saved/v2-looks`.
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
- Text contrast at 4.5:1 or better. Green is a fill with off-white text on top (5.8:1); it is never used as small text on black (3:1).
- Nothing important waits on JavaScript to become visible (drivers are often on a weak signal).
- Respect reduced-motion settings.
