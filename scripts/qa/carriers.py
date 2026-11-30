"""End-to-end check of the carrier finder on the statement step, on THIS machine only.

usage: python3 carriers.py OUT_DIR ENV_FILE

A driver whose statement did not give us the carrier finds it by name, MC number or USDOT number and picks it
from a list. This starts its own copy of the built app (port 3102) pointed at a stand-in for the FMCSA file
(fmcsa_stub.py, port 3199), because this machine cannot reach the real one, and drives a real browser through it.
Needs: local Postgres with demo data (`npm run seed`), `npm run build`, and FAIRHAUL_DEV_MODE=1 in the env file.
"""
import asyncio
import io
import json
import os
import random
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright, Browser, Page

import fmcsa_stub

OUT = Path(sys.argv[1])
ENV_FILE = Path(sys.argv[2])
APP = Path(__file__).resolve().parents[2]
AXE = APP / "node_modules" / "axe-core" / "axe.min.js"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
PORT, STUB_PORT = 3102, 3199
BASE, STUB = f"http://localhost:{PORT}", f"http://127.0.0.1:{STUB_PORT}"

ENV = dict(line.split("=", 1) for line in ENV_FILE.read_text().splitlines() if "=" in line and not line.startswith("#"))
DB = os.environ.get("DATABASE_URL") or ENV["DATABASE_URL"].strip()
assert "localhost" in DB or "127.0.0.1" in DB, "local database only"

PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
SMALL = dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)
DESKTOP = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1, is_mobile=False, has_touch=False)
FINDER = "#carrierQuery"
STATUS = "fieldset p[role=status]"
ALERT = "div.text-bad[role=alert]"

results: list[tuple[bool, str]] = []
console_errors: list[str] = []
names = iter(["Aaron Blake Carter", "Dana Ellis Ford", "Gabriel Hayes Irwin", "Jordan Keene Lopez", "Morgan Nash Ortiz", "Parker Quinn Reyes", "Sam Tate Underwood"])


def sql(query: str) -> list[list[str]]:
    out = subprocess.run(["psql", DB, "-At", "-F", "|", "-c", query], capture_output=True, text=True, check=True).stdout
    return [line.split("|") for line in out.splitlines() if line]


def stub(path: str):
    with urllib.request.urlopen(STUB + path) as r:
        return json.load(r)


def check(ok: bool, what: str):
    results.append((ok, what))
    print(("PASS  " if ok else "FAIL  ") + what)


def png() -> bytes:
    im = Image.frombytes("RGB", (640, 420), random.randbytes(640 * 420 * 3))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def watch(page: Page):
    # A 401/429 on purpose logs "Failed to load resource"; those are checked by status, not here.
    page.on("console", lambda m: console_errors.append(f"{page.url}: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: console_errors.append(f"{page.url}: {e}"))


async def new_driver(browser: Browser, shape: dict, js: bool = True) -> Page:
    """Sign a new driver up through the dev-mode steps (always with scripts on), then hand back a page."""
    ctx = await browser.new_context(reduced_motion="reduce", **shape)
    if AXE.exists():
        await ctx.add_init_script(path=str(AXE))
    p = await ctx.new_page()
    watch(p)
    await p.goto(BASE + "/signup", wait_until="networkidle")
    await p.fill("#phone", f"312555{random.randint(1000, 9999)}")
    await p.get_by_role("button", name="Text me a code").click()
    await p.wait_for_url("**/signup/code")
    await p.fill("#code", (await p.locator("strong.font-display").first.inner_text()).strip())
    await p.get_by_role("button", name="Continue").click()
    await p.wait_for_url("**/signup/cdl")
    await p.set_input_files("#cdl", {"name": "cdl.png", "mimeType": "image/png", "buffer": png()})
    await p.fill("#devName", next(names))
    await p.check("input[name=consent]")
    await p.get_by_role("button", name="Verify my CDL").click()
    await p.wait_for_url("**/signup/equipment")
    await p.locator("input[name=equipment][value=dry_van]").check(force=True)
    await p.get_by_role("button", name="Continue").click()
    await p.wait_for_url("**/signup/done")
    if js:
        return p
    # Same driver, scripts off: carry the login cookie into a context that runs no JavaScript.
    cookies = await ctx.cookies()
    await ctx.close()
    plain = await browser.new_context(java_script_enabled=False, reduced_motion="reduce", **shape)
    await plain.add_cookies(cookies)
    return await plain.new_page()


async def new_statement(p: Page, forget: bool = True, name: str | None = None, mc: str | None = None, dot: str | None = None) -> str:
    """Upload a statement. With forget, make it one whose carrier we could not match, with whatever was 'read' from it."""
    await p.goto(BASE + "/upload", wait_until="networkidle")
    await p.set_input_files("#statement", {"name": "settlement.png", "mimeType": "image/png", "buffer": png()})
    await p.get_by_role("button", name="Upload and read it").click()
    await p.wait_for_url("**/confirm")
    sid = p.url.split("/upload/")[1].split("/")[0]
    if forget:
        read = json.dumps({"dotOnStatement": dot, "dot": dot, "mc": mc, "carrierName": name}).replace("'", "''")
        quoted = "null" if name is None else "'" + name.replace("'", "''") + "'"
        sql(f"update statements set carrier_id = null, carrier_name_on_statement = {quoted}, extracted = extracted || '{read}'::jsonb where id = '{sid}'")
        await p.reload(wait_until="networkidle")
    return sid


async def search(p: Page, text: str, how: str = "button"):
    await p.fill(FINDER, text)
    async with p.expect_response(lambda r: "/api/carriers/search" in r.url, timeout=15000):
        if how == "enter":
            await p.press(FINDER, "Enter")
        else:
            await p.get_by_role("button", name="Search", exact=True).click()
    await p.wait_for_timeout(250)


async def listed(p: Page) -> list[str]:
    return [" | ".join(t.strip() for t in (await el.inner_text()).splitlines() if t.strip()) for el in await p.locator("fieldset label:has(input[name=dot])").all()]


async def look(p: Page, name: str, what: str):
    wide = await p.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
    check(not wide, f"{what}: no sideways scroll")
    if AXE.exists():
        found = await p.evaluate("async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map(v => v.id + ' x' + v.nodes.length)")
        check(not found, f"{what}: accessibility findings {found}")
    await p.screenshot(path=str(OUT / f"{name}.png"), full_page=True)


def statement(sid: str) -> list[str]:
    rows = sql(
        "select s.status, coalesce(c.dot,''), coalesce(c.legal_name,''), coalesce(c.mc,''), (c.fmcsa_checked_at is not null)::text, s.flag_reasons::text "
        f"from statements s left join carriers c on c.id = s.carrier_id where s.id = '{sid}'"
    )
    return rows[0] if rows else []


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    fmcsa_stub.serve(STUB_PORT)
    # Start from no test drivers: the fifth sign-up from one network in a day is held for review, and a held driver's
    # statements are held too, which is not what this script is checking.
    subprocess.run(["sh", str(APP / "scripts/qa/reset-local.sh")], check=True, capture_output=True)
    # Carriers this script created on an earlier run would otherwise be "already on the site".
    sql("delete from carriers where is_demo = false and dot in ('53467','3687357','1285010','80806','54283','777123') and id not in (select carrier_id from statements where carrier_id is not null)")
    server = subprocess.Popen(
        ["npx", "next", "start", "-p", str(PORT)],
        cwd=APP,
        env={**os.environ, "FMCSA_CENSUS_URL": f"{STUB}/census.json"},
        stdout=open("/tmp/fh-carriers.log", "w"),
        stderr=subprocess.STDOUT,
    )
    try:
        for _ in range(60):
            try:
                if urllib.request.urlopen(BASE + "/api/health", timeout=2).status == 200:
                    break
            except Exception:  # noqa: BLE001
                time.sleep(1)
        else:
            raise SystemExit("the app did not start; see /tmp/fh-carriers.log")
        await run()
    finally:
        server.terminate()


async def run():
    # 0. The search is for signed-in drivers only.
    try:
        urllib.request.urlopen(BASE + "/api/carriers/search?q=werner")
        check(False, "the search refuses a visitor who is not signed in")
    except urllib.error.HTTPError as e:
        check(e.code == 401, f"the search refuses a visitor who is not signed in (HTTP {e.code})")

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)

        # ---- Driver 1 (phone): a statement with no carrier on it at all.
        p = await new_driver(browser, PHONE)
        sid = await new_statement(p)
        text = await p.inner_text("main")
        check("Who paid you?" in text and "We couldn't read the carrier on your statement" in text and "Find your carrier below" in text, "nothing read: the step asks who paid, by name, MC or USDOT number")
        check(await p.input_value(FINDER) == "" and not await listed(p), "nothing read: the box starts empty, with no list")
        await look(p, "01-phone-nothing-read", "[phone] nothing read")

        await p.get_by_role("button", name="Yes, that's right").click()
        await p.wait_for_selector(ALERT)
        check("Search for your carrier by name, MC number or USDOT number" in await p.inner_text(ALERT) and "/confirm" in p.url, "sending the step with nothing typed asks for a search")

        # By name. Enter searches; it must not send the whole form.
        await search(p, "werner enterprises", how="enter")
        got = await listed(p)
        check("/confirm" in p.url and statement(sid)[0] == "pending_confirm", "Enter in the search box searches and does not send the form")
        check(len(got) == 4 and got[0].startswith("WERNER ENTERPRISES INC | Omaha, NE · USDOT 53467 · MC 138328 · 9,863 trucks"), f"by name: the biggest active fleet is first, with its place and both numbers: {got[:1]}")
        check(got[2].startswith("WERNER ENTERPRISES LLC") and "Not active with FMCSA" in got[3], f"by name: unknown fleet size after known ones, inactive carriers last and marked: {[g.split(' | ')[0] for g in got]}")
        check("4 matches. Tap yours." in await p.inner_text(STATUS), "by name: says how many matched")
        await look(p, "02-phone-by-name", "[phone] results by name")

        # Matches on screen, none picked: the button asks for a pick without a round trip.
        posts: list[str] = []
        p.on("request", lambda r: posts.append(r.url) if r.method == "POST" else None)
        await p.get_by_role("button", name="Yes, that's right").click()
        await p.wait_for_selector(ALERT)
        check("Pick your carrier from the list, then continue." in await p.inner_text(ALERT) and not posts, f"with matches showing and none picked, the button asks for a pick and sends nothing (posts: {len(posts)})")

        # By MC number, by USDOT number, and a bare number that is one carrier's MC and another's USDOT.
        await search(p, "MC 1285010")
        check(await p.locator(ALERT).count() == 0, "a new search takes the earlier 'pick your carrier' message down")
        got = await listed(p)
        check(len(got) == 1 and got[0].startswith("PAGNALI TRANS INC | Orland Park, IL · USDOT 3687357 · MC 1285010 · 33 trucks"), f"by MC number: {got}")
        check("1 match. Tap it if it's yours." in await p.inner_text(STATUS), "one match is still the driver's to pick")
        await search(p, "usdot 3687357")
        got = await listed(p)
        check(len(got) == 1 and got[0].startswith("PAGNALI TRANS INC"), f"by USDOT number: {got}")
        await search(p, "1285010")
        got = await listed(p)
        check(len(got) == 2 and {g.split(" | ")[0] for g in got} == {"PAGNALI TRANS INC", "MORGAN TRANSPORT"}, f"a bare number lists the carrier with that MC and the one with that USDOT: {[g.split(' | ')[0] for g in got]}")
        check(any("O'Fallon, MO · USDOT 1285010" in g for g in got), "city names are written the way people read them")

        # A name filed with spaces between initials.
        stub("/_reset")
        await search(p, "JB Hunt")
        got = await listed(p)
        asked = [q.get("$where", "") for q in stub("/_log")]
        check(len(got) == 2 and got[0].startswith("J B HUNT TRANSPORT INC"), f"'JB Hunt' finds J B HUNT TRANSPORT INC: {[g.split(' | ')[0] for g in got]}")
        check(len(asked) == 2 and "'%JB%'" in asked[0] and "'%JB%'" not in asked[1] and "'%HUNT%'" in asked[1], "it asked again without the two-letter word only after the first try found nothing")
        check(not any("Also known as" in g for g in got), "a filler DBA name (NONE) is not shown")

        # More matches than fit, with carriers already on the site first.
        await search(p, "freight")
        got = await listed(p)
        heads = [g.split(" | ")[0] for g in got]
        check(len(got) == 10 and heads[:2] == ["GHI FREIGHT LLC", "YZA FREIGHT CORP"] and heads[2] == "KEYSTONE FREIGHTWAYS 14", f"carriers already on the site come first, then FMCSA's biggest: {heads[:4]}")
        check("Showing 10 matches, biggest fleets first" in await p.inner_text(STATUS), "says when there are more matches than shown")
        await look(p, "03-phone-many", "[phone] ten results")

        # Long names and a DBA name.
        await search(p, "transcontinental")
        got = await listed(p)
        check(len(got) == 1 and "Also known as ITRELDS NORTH AMERICA REFRIGERATED EXPRESS" in got[0] and "MC 700001 · FF 22334" in got[0], "a real DBA name and a second docket number are shown")
        await look(p, "04-phone-long-name", "[phone] a very long name")
        await search(p, "swift transportation")
        check("Also known as SWIFT TRANSPORTATION" in (await listed(p))[0], "the DBA name is shown under the legal name")

        # Nothing found, and nothing to search for.
        await search(p, "zzzz nothing")
        check(not await listed(p) and "No carrier found for “zzzz nothing”" in await p.inner_text(STATUS), "no match: says so and points to the MC or USDOT number")
        await look(p, "05-phone-none", "[phone] nothing found")
        await search(p, "a")
        check("Type at least two letters of the name" in await p.inner_text(STATUS), "one letter: asks for more")
        await p.fill(FINDER, "")
        await p.wait_for_timeout(200)
        check(await p.locator(STATUS).count() == 0 and not await listed(p), "emptying the box clears the list and the message")

        # A slow answer.
        stub("/_control?mode=slow")
        await p.fill(FINDER, "pagnali")
        await p.get_by_role("button", name="Search", exact=True).click()
        await p.wait_for_selector(f"{STATUS}:has-text('Looking it up')")
        check(await p.get_by_role("button", name="Search", exact=True).is_disabled(), "while searching: says so, and the Search button waits")
        await p.screenshot(path=str(OUT / "06-phone-searching.png"), full_page=True)
        await p.wait_for_selector("fieldset label:has(input[name=dot])")
        stub("/_control?mode=up")

        # Pick and confirm.
        await search(p, "werner")
        await p.locator("fieldset label", has_text="WERNER ENTERPRISES INC").first.click()
        check(await p.locator("input[name=dot][value='53467']").is_checked() and await p.locator(ALERT).count() == 0, "tapping a carrier picks it, with no old message left on the screen")
        await look(p, "07-phone-picked", "[phone] a carrier picked")
        await p.get_by_role("button", name="Yes, that's right").click()
        await p.wait_for_url("**/rate")
        got = statement(sid)
        check(got[:5] == ["verified", "53467", "WERNER ENTERPRISES INC", "138328", "true"], f"the statement is saved under the picked carrier, with its MC number kept: {got}")
        await p.context.close()

        # ---- Driver 2 (desktop): the carrier's name was read from the statement, so the list is there on opening.
        p = await new_driver(browser, DESKTOP)
        async with p.expect_response(lambda r: "/api/carriers/search" in r.url, timeout=15000):
            sid = await new_statement(p, name="Swift Transportation")
        await p.wait_for_selector("fieldset label:has(input[name=dot])")
        check(await p.input_value(FINDER) == "Swift Transportation" and (await listed(p))[0].startswith("SWIFT TRANSPORTATION CO OF ARIZONA LLC"), "a name read from the statement is looked up as the step opens")
        check("We read “Swift Transportation” on your statement" in await p.inner_text("main"), "and the step says what was read")
        await look(p, "08-desktop-name-read", "[desktop] name read from the statement")
        # An MC number read from a statement is matched at upload when exactly one carrier holds it; here it was not.
        sql(f"update statements set extracted = extracted || '{{\"mc\": \"999999999\"}}'::jsonb, carrier_name_on_statement = null where id = '{sid}'")
        await p.reload(wait_until="networkidle")
        check(await p.input_value(FINDER) == "MC 999999999" and "We read MC 999999999 on your statement but couldn't match it" in await p.inner_text("main"), "an MC number read from the statement starts the search")

        # "Fix something" on a statement whose carrier is known: the finder is there, and optional.
        await p.context.close()
        p = await new_driver(browser, DESKTOP)
        sid = await new_statement(p, forget=False)
        check(await p.locator(FINDER).count() == 0 and "GHI FREIGHT LLC" in await p.inner_text("main"), "a statement with a known carrier does not ask who paid")
        await p.get_by_role("button", name="Fix something").click()
        await p.wait_for_selector(FINDER)
        check("Not GHI FREIGHT LLC? Search by name, MC number or USDOT number" in await p.inner_text("fieldset:has(#carrierQuery)"), "fixing: the carrier can be changed by the same search")
        await search(p, "pagnali")
        await look(p, "09-desktop-fixing", "[desktop] fixing, with a search")
        await p.fill(FINDER, "")
        await p.get_by_role("button", name="Save and continue").click()
        await p.wait_for_url("**/rate")
        check(statement(sid)[1] == "900000001", "fixing with the search left empty keeps the carrier")
        await p.context.close()

        p = await new_driver(browser, DESKTOP)
        sid = await new_statement(p, forget=False)
        await p.get_by_role("button", name="Fix something").click()
        await search(p, "mc1285010")
        await p.locator("fieldset label", has_text="PAGNALI TRANS INC").first.click()
        await p.get_by_role("button", name="Save and continue").click()
        await p.wait_for_url("**/rate")
        check(statement(sid)[1:4] == ["3687357", "PAGNALI TRANS INC", "1285010"], f"fixing can change the carrier to one found by MC number: {statement(sid)}")
        await p.context.close()

        # ---- Driver 3 (small phone): FMCSA cannot be reached.
        p = await new_driver(browser, SMALL)
        sid = await new_statement(p)
        stub("/_control?mode=down")
        await search(p, "swift")  # a carrier that is not on the site yet
        check("We can't reach FMCSA's carrier list right now" in await p.inner_text(STATUS) and not await listed(p), "FMCSA down, name search: says so and asks for the USDOT number")
        await look(p, "10-small-fmcsa-down", "[320px] FMCSA down")
        await search(p, "freight")
        got = await listed(p)
        check(len(got) == 2 and "some carriers may be missing" in await p.inner_text(STATUS), f"FMCSA down: carriers already on the site are still found, with a note: {[g.split(' | ')[0] for g in got]}")
        await look(p, "11-small-known-only", "[320px] FMCSA down, known carriers")
        await p.fill(FINDER, "USDOT 777123")
        await p.get_by_role("button", name="Yes, that's right").click()
        await p.wait_for_url("**/rate")
        got = statement(sid)
        check(got[0] == "flagged" and got[1] == "777123" and got[4] == "false" and "carrier_unverified" in got[5], f"FMCSA down: a typed USDOT number is taken and the statement held for review: {got}")
        stub("/_control?mode=up")
        await p.context.close()

        # ---- Driver 4 (phone, scripts off): the same job through the form alone.
        p = await new_driver(browser, PHONE, js=False)
        sid = await new_statement(p)
        check(await p.locator(FINDER).count() == 1 and "Who paid you?" in await p.inner_text("main"), "scripts off: the search box is on the page")
        await p.fill(FINDER, "pagnali trans")
        await p.get_by_role("button", name="Yes, that's right").click()
        await p.wait_for_load_state("networkidle")
        got = await listed(p)
        alert = await p.inner_text(ALERT) if await p.locator(ALERT).count() else ""
        check(len(got) == 1 and got[0].startswith("PAGNALI TRANS INC") and "Pick your carrier from the list, then continue." in alert, f"scripts off: sending a typed name comes back with the matches to pick from: {got} / {alert!r}")
        check(await p.input_value(FINDER) == "pagnali trans", "scripts off: what was typed is still in the box")
        await p.screenshot(path=str(OUT / "12-phone-no-scripts.png"), full_page=True)
        if got:
            await p.locator("input[name=dot][value='3687357']").check(force=True)
            await p.get_by_role("button", name="Yes, that's right").click()
            await p.wait_for_load_state("networkidle")
        got = statement(sid)
        # (By now this machine has signed up five drivers in a day, so the account itself is held for review. That is the fraud rule, not the finder.)
        check("/rate" in p.url and got[1:3] == ["3687357", "PAGNALI TRANS INC"], f"scripts off: picking and sending saves the statement under that carrier: {p.url.replace(BASE, '')} {got}")
        await p.context.close()

        # ---- Driver 5: a script hammering the search is slowed down; a person never gets near the limit.
        p = await new_driver(browser, PHONE)
        await new_statement(p)
        codes = await p.evaluate("async () => { const out = []; for (let i = 0; i < 24; i++) out.push((await fetch('/api/carriers/search?q=werner')).status); return out; }")
        check(codes[:20] == [200] * 20 and codes[20:] == [429] * 4, f"twenty searches a minute go through, then the search says slow down: {codes[18:]}")
        await p.fill(FINDER, "werner")
        await p.get_by_role("button", name="Search", exact=True).click()
        await p.wait_for_selector(f"{STATUS}:has-text('Too many searches')")
        check(True, "the page explains the wait")
        await p.context.close()
        await browser.close()

    check(not console_errors, f"no console errors ({len(console_errors)}): {console_errors[:4]}")
    failed = [what for ok, what in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
