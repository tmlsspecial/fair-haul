# Star program: design (Nov 30, 2026)

## Why
The owner wants uploading every week and inviting other drivers to be worth a driver's while. The first 1,000
drivers earn stars, and stars buy trucker gear in a store on the site.

## Decided by the owner (Nov 30, 2026)
- First 1,000 drivers only. 2 stars for each statement, 1 star for each invite.
- Stars only for statements from the last 4 pay weeks.
- Everything happens on fairhaul.net. The shipping address is asked for only at checkout.
- The lowest an item can cost, and so the minimum to redeem, is 10 stars (first said 5, changed the same day).
- The owner sets every item's star price. Claude proposed 20 product ideas; he picked 12 and priced them:
  10 stars: tire thumper, dual-head tire gauge, leather-palm work gloves, fifth-wheel pin puller.
  15 stars: hi-vis vest, FAIR HAUL trucker hat, E-track straps (2-pack), ratchet straps (2-pack).
  20 stars: rechargeable headlamp, memory-foam seat cushion, Founding Driver hoodie.
  30 stars: Bluetooth trucker headset.
  (Not picked: 12-volt charger, storage clipboard, glad hand lock, tumbler, shower bag, road atlas, lunch box oven, dash cam.)
- "Add an image to every single item." Each of the 12 has a picture.

## Claude's calls (said to the owner; change if he objects)
- A member is a driver whose CDL check passed, numbered 1 to 1,000 in the order that happened ("Founding driver #12").
  After 1,000 the program takes no new members; members keep earning.
- A statement earns when it is verified (automatically or by the owner in review), its pay week ended no more than
  28 days before it was uploaded, and the driver has not already earned for that calendar week. Stars come back out
  if the statement is later rejected.
- An invite counts when the invited driver's first statement is verified. Each member has a personal link and a
  6-character code a friend can type at sign-up. The inviter sees counts, never names. Invites keep earning after the
  1,000 spots are full.
- Stars never depend on what the statement or the rating says. The site says drivers are rewarded for uploads.
- The owner ships. Orders show in the owner page with the address; he marks them shipped or cancels (stars go back).
- The shipping address is erased 60 days after an order is shipped or cancelled.
- No card payments, no cash value, no transfers.
- Ships dark: the program is off until the owner switches it on in the owner page, and the store has its own switch.
  A product shows to drivers only when the owner has priced it (10 stars or more) and ticked it.
- Switching the program on pays for statements already on the site only if their pay week ended in the last 28 days,
  counted from that day. It does not reach back further, so what the owner owes on day one stays small and matches
  "past 4 weeks max".
- The store cannot open while the program is off, and switching the program off closes it. It stays closed when the
  program comes back, until the owner opens it again.
- Founding numbers are stored when a driver is verified (they used to be counted each time a badge was shown), so a
  number can never change or be shown for two drivers. Drivers verified earlier were numbered by a migration.
- The pictures are drawings Claude made of each kind of item, in the site's three colors. They are not photos: there
  are no photos of the items the owner will ship yet, and product photos from other sites are not his to use. The
  store and the Terms say the item received can differ in brand and color. A photo of the real item replaces a
  drawing by adding the file to `public/store` and storing its name on the item.
- An invite link carries the inviter's code where a campaign name would go. The code credits the inviter and is left
  out of the visit totals.

## Approaches considered
1. Store on fairhaul.net, owner ships. Chosen by the owner: "I want to do everything on the website."
2. Stars become a code for an outside shop. Keeps addresses off the site, but needs a second system.
3. Fixed gifts at star milestones. Simplest, but drivers do not choose.

## Non-goals (v1)
Paying with money, shipping outside the US, texts or emails about orders, returns handling, product photos uploaded by
the owner (he sends photos; they are added to the repo), stars for anything but statements and invites.

## Anti-goals
- Paying for old or fake statements: the rankings must stay made of real, recent pay.
- A reward that leans on what a driver reports about a carrier.
- Holding home addresses longer than shipping needs.

## Shape
- Rules, pure and tested: `src/lib/stars.ts` (and `src/lib/invite-code.ts`). Database work: `src/lib/star-program.ts`.
- Pictures: `public/store/<item>.svg`, shown by `GearArt` in `src/components/stars.tsx`.
- Tables: `settings`, `star_events` (the ledger; balance = sum), `products`, `orders`; `drivers` gains
  `founding_number`, `invite_code`, `invited_by`.
- Driver pages: `/stars` (what it is, balance, invite link, gear, orders), `/stars/[slug]` (checkout), a card on the
  upload result page, a row on `/me`.
- Owner page: `/admin/stars` (switches, totals, orders, products).
- Hooks: sign-up (invite code), CDL verified (founding number), statement verified (award), owner review (award or
  take back).

## Build order
Rules and tests, tables, awarding, hooks, driver pages, owner page, Terms and Privacy, end-to-end check, ship dark.
