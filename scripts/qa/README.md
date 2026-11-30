# Screen walkthrough (local only)

These scripts click through every FAIR HAUL screen on a local dev-mode server and screenshot each state,
at desktop (1440px) and phone (390px) size. They are how a design or copy change gets checked before it ships.
They never touch the live site or the live database.

Needs: Python 3 with `playwright` and `Pillow`, Google Chrome, a local Postgres, and `.env.local` with `FAIRHAUL_DEV_MODE=1`.

```bash
npm run build && npm run seed            # demo carriers in the local database
npm i --no-save axe-core                 # optional: accessibility checks on every screen
sh scripts/qa/serve-local.sh fresh       # demo data on :3100, an empty "launch day" database on :3101
python3 scripts/qa/walk.py http://localhost:3100 /tmp/fhshots/seeded .env.local both
python3 scripts/qa/walk.py http://localhost:3101 /tmp/fhshots/empty  .env.local both --empty
python3 scripts/qa/report.py /tmp/fhshots detail     # sideways scroll, console errors, accessibility findings
python3 scripts/qa/probe.py http://localhost:3100 /tmp/fhshots/probe   # hero without JavaScript, phone menu, tap targets
python3 scripts/qa/sheet.py grid /tmp/sheet.png 390 900 4 /tmp/fhshots/seeded/phone/1*.png   # contact sheet for review
python3 scripts/qa/visits.py http://localhost:3100 /tmp/fhshots/visits .env.local    # visit counting, end to end
(cd scripts/qa && python3 carriers.py /tmp/fhshots/carriers ../../.env.local)        # finding a carrier by name, MC or USDOT number
python3 scripts/qa/stars.py http://localhost:3100 /tmp/fhshots/stars .env.local      # the star program and the review queue, end to end
sh scripts/qa/db-tests.sh                                                            # the star ledger against a throwaway local database
```

`walk.py` covers: logged-out pages, sign-up (with its error and loading states), upload, confirm, rating, result,
the signed-in pages, a refused duplicate statement, an account held for review, the owner review queue, the
owner's Numbers page and the owner's Stars page as it ships (both switches off).
`peek.py` signs a fresh driver in and screenshots just the paths you name.

`visits.py` checks visit counting in a real browser: a tagged link, the sign-up steps, a signed-in driver coming
back, a link opened inside Instagram, and the owner's own visits being left out. It empties the local visit totals
first, then compares what was stored with what should have been counted. The walk's browser announces itself as
HeadlessChrome and is treated as a bot, so `walk.py` never adds to the totals; `visits.py` sends a normal user agent.

`carriers.py` checks the carrier finder on the statement step: search by name, MC number, USDOT number and a bare number,
the pick list, a name read from the statement, changing the carrier under Fix something, FMCSA being down, the page with
scripts turned off, and the search limit. This machine cannot reach FMCSA, so the script starts its own copy of the app on
:3102 pointed (through `FMCSA_CENSUS_URL`) at `fmcsa_stub.py`, a stand-in that answers the same requests from a small sample
shaped like the real file. The real file's answers are checked on every start of the live site instead (see the
"FMCSA search by name works" lines in the deploy log).

`stars.py` switches the star program on and walks all of it in a real browser: the owner's switches and item list, a
visitor's Stars page, a driver earning for an upload, invites by link and by typed code, the store closed and open, checkout
with a shipping address, orders shipped and cancelled, stock running out, the address being erased after 60 days, and the
picture on every item. It also clicks through the owner's review queue (Approve, Reject, and Enter in the note box), because
stars follow those decisions; on Nov 30, 2026 this is what caught Approve being recorded as a rejection. It ends by switching
the program off again, so the other checks see the site as it ships. The rules about money (once per statement, once per week,
no double spend, cancel gives back once) are in `src/lib/star-program.db.test.ts`; `db-tests.sh` creates the database
`fairhaul_test`, applies the migrations and runs them. A plain `npm test` skips those tests.

## Design detector (optional)

`detect.py` runs the Impeccable skill's design detector on every rendered screen, signed-in ones included. It catches
what screenshots and axe don't: lines of text that run too long, headings with no air above them, cards inside cards.

```bash
python3 scripts/qa/detect.py http://localhost:3100 /tmp/fhshots/detect .env.local both
```

It needs the Impeccable helper program, which is downloaded (and checksum-verified) the first time
`.claude/skills/impeccable/scripts/impeccable` runs on a machine. Two findings on the home page are intended and stay:
the NET PAY plate on the settlement paper ("nested-cards") and the EXIT tab on the rankings sign ("side-tab").
The reasons are recorded in `PRODUCT.md` and `.impeccable/config.json`.
