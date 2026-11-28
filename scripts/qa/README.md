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
```

`walk.py` covers: logged-out pages, sign-up (with its error and loading states), upload, confirm, rating, result,
the signed-in pages, a refused duplicate statement, an account held for review, and the owner review queue.
`peek.py` signs a fresh driver in and screenshots just the paths you name.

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
