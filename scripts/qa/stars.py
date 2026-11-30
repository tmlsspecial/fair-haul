"""End-to-end check of the star program, on THIS machine only.

usage: python3 stars.py BASE_URL OUT_DIR ENV_FILE        (BASE_URL is the local demo-data server, e.g. :3100)

Walks the whole program in a real browser: the owner switches it on, drivers sign up (one by an invite link, one by
a typed code), upload statements, earn stars, order gear with a shipping address, and the owner ships and cancels.
It ends by switching the program off again, so the other local checks see the site as it ships.
Needs: local Postgres with demo data, a built app served by serve-local.sh, FAIRHAUL_DEV_MODE=1 and ADMIN_PASSWORD
in the env file. The money rules themselves (once per week, no double spend, ...) are in `sh scripts/qa/db-tests.sh`.
"""
import asyncio
import io
import os
import random
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright, Browser, Page

BASE = sys.argv[1].rstrip("/")
OUT = Path(sys.argv[2])
ENV_FILE = Path(sys.argv[3])
APP = Path(__file__).resolve().parents[2]
AXE = APP / "node_modules" / "axe-core" / "axe.min.js"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
assert re.match(r"https?://(localhost|127\.0\.0\.1)(:\d+)?$", BASE), "local servers only"

ENV = dict(line.split("=", 1) for line in ENV_FILE.read_text().splitlines() if "=" in line and not line.startswith("#"))
DB = os.environ.get("DATABASE_URL") or ENV["DATABASE_URL"].strip()
assert "localhost" in DB or "127.0.0.1" in DB, "local database only"
OWNER_PASSWORD = ENV["ADMIN_PASSWORD"].strip()

PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
SMALL = dict(viewport={"width": 320, "height": 640}, device_scale_factor=2, is_mobile=True, has_touch=True)
DESKTOP = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1, is_mobile=False, has_touch=False)
ALERT = "div.text-bad[role=alert]"

results: list[tuple[bool, str]] = []
console_errors: list[str] = []
names = iter(["Avery Stone Hale", "Blake Turner Reyes", "Casey Monroe Diaz", "Devon Price Ward", "Ellis Grant Soto", "Finley Brooks Kane", "Gray Sutton Vega"])


def sql(query: str) -> list[list[str]]:
    out = subprocess.run(["psql", DB, "-At", "-F", "|", "-c", query], capture_output=True, text=True, check=True).stdout
    return [line.split("|") for line in out.splitlines() if line]


def check(ok: bool, what: str):
    results.append((ok, what))
    print(("PASS  " if ok else "FAIL  ") + what)


def status(path: str) -> int:
    try:
        return urllib.request.urlopen(BASE + path).status
    except urllib.error.HTTPError as e:
        return e.code


def png() -> bytes:
    im = Image.frombytes("RGB", (640, 420), random.randbytes(640 * 420 * 3))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


def watch(page: Page):
    page.on("console", lambda m: console_errors.append(f"{page.url}: {m.text}") if m.type == "error" and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: console_errors.append(f"{page.url}: {e}"))


async def look(p: Page, name: str, what: str):
    wide = await p.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
    check(not wide, f"{what}: no sideways scroll")
    if AXE.exists():
        found = await p.evaluate("async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map(v => v.id + ' x' + v.nodes.length)")
        check(not found, f"{what}: accessibility findings {found}")
    await p.evaluate("Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))))")
    await p.screenshot(path=str(OUT / f"{name}.png"), full_page=True)


async def context(browser: Browser, shape: dict) -> Page:
    ctx = await browser.new_context(reduced_motion="reduce", **shape)
    if AXE.exists():
        await ctx.add_init_script(path=str(AXE))
    p = await ctx.new_page()
    watch(p)
    return p


async def sign_up(p: Page, link: str | None = None, code: str | None = None, expect_code_error: bool = False) -> str:
    """Sign a new driver up through the dev-mode steps. Returns the driver's id."""
    if link:
        await p.goto(link, wait_until="networkidle")  # the invite link: the visit note now carries the inviter's code
    await p.goto(BASE + "/signup", wait_until="networkidle")
    phone = f"312555{random.randint(1000, 9999)}"
    await p.fill("#phone", phone)
    if code is not None:
        await p.locator("summary", has_text="Have an invite code?").click()
        await p.fill("#invite", code)
    await p.get_by_role("button", name="Text me a code").click()
    if expect_code_error:
        await p.wait_for_selector(ALERT)
        return ""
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
    return sql(f"select id from drivers where phone = '+1{phone}'")[0][0]


async def upload(p: Page, held: bool = False) -> str:
    """Upload one statement and go through to the result page. Returns the statement id.
    With held, the name read from the statement is not the driver's, so it is held for the owner to look at."""
    await p.goto(BASE + "/upload", wait_until="networkidle")
    await p.set_input_files("#statement", {"name": "settlement.png", "mimeType": "image/png", "buffer": png()})
    await p.get_by_role("button", name="Upload and read it").click()
    await p.wait_for_url("**/confirm")
    sid = p.url.split("/upload/")[1].split("/")[0]
    if held:
        sql(f"update statements set name_on_statement = 'Somebody Else Entirely' where id = '{sid}'")
    await p.get_by_role("button", name="Yes, that's right").click()
    await p.wait_for_url("**/rate")
    await p.get_by_role("link", name="Skip for now").click()
    await p.wait_for_url("**/result")
    return sid


async def pictures(p: Page, within: str) -> list[bool]:
    """Load every item picture inside `within` (they wait until scrolled to) and say which ones really drew."""
    return await p.evaluate(
        """async (sel) => {
            const imgs = [...document.querySelectorAll(sel + ' img')];
            for (const i of imgs) i.loading = 'eager';
            await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
            return imgs.map((i) => i.complete && i.naturalWidth > 0);
        }""",
        within,
    )


def queue_card(boss: Page, section: str, name: str):
    """One card in the owner's review queue, in the Drivers or the Statements list."""
    return boss.locator("section", has=boss.get_by_role("heading", name=re.compile("^" + section))).locator("div.card", has_text=name)


def balance(driver_id: str) -> int:
    return int(sql(f"select coalesce(sum(stars), 0) from star_events where driver_id = '{driver_id}'")[0][0])


async def owner_note(p: Page, part: str) -> bool:
    """The line the owner page shows after an action. Waits for it: the page updates a moment after the address does."""
    try:
        await p.locator("main > div[role=status]", has_text=part).wait_for(timeout=5000)
        return True
    except Exception:
        return False


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(["sh", str(APP / "scripts/qa/reset-local.sh")], check=True, capture_output=True)
    sql("delete from orders; delete from star_events; delete from products; delete from review_actions; update drivers set founding_number = null, invite_code = null, invited_by = null")

    # 0. Shipped state: the program is off and nothing about stars shows.
    check(status("/stars") == 404 and status("/stars/tire-thumper") == 404, "program off: the Stars pages do not exist for anyone")
    slugs = ["tire-thumper", "tire-gauge", "work-gloves", "hi-vis-vest", "fair-haul-hat", "headlamp", "pin-puller", "e-track-straps", "ratchet-straps", "seat-cushion", "founding-hoodie", "headset"]
    served = [urllib.request.urlopen(f"{BASE}/store/{slug}.svg").headers.get_content_type() for slug in slugs]
    check(served == ["image/svg+xml"] * 12, f"each of the 12 items has a picture file the site serves: {set(served)}")

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)

        p = await context(browser, PHONE)
        await p.goto(BASE + "/signup", wait_until="networkidle")
        check(await p.locator("summary", has_text="invite code").count() == 0, "program off: sign-up does not ask for an invite code")
        await p.goto(BASE + "/", wait_until="networkidle")
        check("stars" not in (await p.inner_text("#start")).lower(), "program off: the home page says nothing about stars")
        await p.context.close()

        # 1. The owner's page.
        boss = await context(browser, DESKTOP)
        await boss.goto(BASE + "/admin/login", wait_until="networkidle")
        await boss.fill("#password", OWNER_PASSWORD)
        await boss.get_by_role("button", name="Log in").click()
        await boss.wait_for_url("**/admin")
        check(await boss.get_by_role("link", name="Stars", exact=True).count() == 1, "the review queue links to the Stars page")
        await boss.goto(BASE + "/admin/stars", wait_until="networkidle")
        text = await boss.inner_text("main")
        check("The star program is off" in text and "The store is closed" in text and "12 of 12 items are showing" in text, "owner page: both switches off, the 12 picked items loaded and priced")
        prices = dict((r[0], r[1]) for r in sql("select slug, stars from products"))
        check(
            [prices[s] for s in ("tire-thumper", "tire-gauge", "work-gloves", "pin-puller")] == ["10"] * 4
            and [prices[s] for s in ("hi-vis-vest", "fair-haul-hat", "e-track-straps", "ratchet-straps")] == ["15"] * 4
            and [prices[s] for s in ("headlamp", "seat-cushion", "founding-hoodie")] == ["20"] * 3
            and prices["headset"] == "30",
            f"the star prices are the ones the owner gave: {sorted(set(prices.values()))}",
        )
        drawn = await pictures(boss, "main ul li.card")
        check(len(drawn) == 12 and all(drawn), f"owner page: every item row shows its picture ({sum(drawn)} of {len(drawn)})")
        await look(boss, "01-owner-off", "[desktop] owner page, program off")

        await boss.get_by_role("button", name="Open the store").click()
        await boss.wait_for_url("**/admin/stars?note=*")
        check(await owner_note(boss, "can't open yet") and sql("select count(*) from settings where key = 'stars_store' and value = 'on'")[0][0] == "0", "the store cannot open while the program is off")

        thumper = boss.locator("li.card", has=boss.locator("input[name=name][value='Tire thumper']"))
        await thumper.locator("input[name=stars]").fill("5")
        await thumper.get_by_role("button", name="Save").click()
        await boss.wait_for_url("**/admin/stars?note=price")
        check(await owner_note(boss, "10 or more") and sql("select stars from products where slug = 'tire-thumper'")[0][0] == "10", "a star price under 10 is refused and nothing changes")

        await boss.get_by_role("button", name="Turn the program on").click()
        await boss.get_by_text("The star program is on").wait_for()
        check("The store is closed" in await boss.inner_text("main"), "the owner turns the program on; the store stays closed until he opens it")

        # 2. A visitor sees the program.
        p = await context(browser, PHONE)
        await p.goto(BASE + "/stars", wait_until="networkidle")
        text = await p.inner_text("main")
        check("The first 1,000 drivers earn stars." in text and "1,000 of 1,000 founding spots left." in text and "Sign up free" in text, "visitor: the Stars page explains the program and counts the spots")
        check("2 stars" in text and "1 star" in text and "10 stars" in text and "whatever your statement or your rating says" in text, "visitor: the three rules and the same-stars-whatever-you-report promise")
        gear = [(await li.inner_text()).split("\n")[0] for li in await p.locator("main ul li.card").all()]
        check(len(gear) == 12 and gear[0] == "Tire thumper" and gear[-1] == "Bluetooth trucker headset", f"visitor: 12 items, cheapest first: {gear[0]} … {gear[-1]}")
        check("The pictures show the kind of item. Brand and color can differ." in text, "visitor: the store says its pictures are of the kind of item, not the exact one")
        check(await p.get_by_role("link", name=re.compile("Get it")).count() == 0, "visitor: nothing can be ordered without an account")
        drawn = await pictures(p, "main ul li.card")
        check(len(drawn) == 12 and all(drawn), f"visitor: every item has a picture and it loads ({sum(drawn)} of {len(drawn)})")
        await look(p, "02-phone-visitor", "[phone] Stars page for a visitor")
        await p.goto(BASE + "/", wait_until="networkidle")
        check("stars for every statement" in await p.inner_text("#start") and await p.locator("#start").get_by_role("link", name="How stars work").count() == 1, "program on: the home page's founding section mentions stars and links to them")
        await p.context.close()

        # 3. Driver A: founding driver #1.
        a = await context(browser, PHONE)
        a_id = await sign_up(a)
        done = await a.inner_text("main")
        check("Founding Driver #1" in done.replace("\n", " ") and "earns 2 stars" in done, "driver A is Founding Driver #1 and is told statements earn stars")
        await a.goto(BASE + "/stars", wait_until="networkidle")
        text = await a.inner_text("main")
        a_code = sql(f"select invite_code from drivers where id = '{a_id}'")[0][0]
        check(re.fullmatch(r"[A-HJKMNP-Z2-9]{6}", a_code) is not None and a_code in text, f"driver A has an invite code and sees it ({a_code})")
        check("Next: any 10-star item, 10 more stars." in text, "driver A at 0 stars is told what the first item takes")
        # The invite message: copied to the clipboard here (a phone would open its share sheet instead).
        await a.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=BASE)
        await a.evaluate("Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })")
        await a.get_by_role("button", name="Text your link to a driver").click()
        await a.get_by_role("button", name="Copied. Paste it in a text").wait_for()
        sent = await a.evaluate("navigator.clipboard.readText()")
        check("I get a star toward free gear if you add a statement." in sent and sent.endswith(f"/?ref=invite.{a_code.lower()}"), f"the invite message says the sender gets a star, and ends with A's own link: {sent!r}")
        check("The store opens soon" in text and len(await a.locator("main ul li.card").all()) == 12 and await a.get_by_role("link", name=re.compile("Get it")).count() == 0, "store closed: the gear shows, with nothing to order yet")
        await look(a, "03-phone-member-zero", "[phone] a new founding driver's Stars page")

        s1 = await upload(a)
        card = await a.locator("section[aria-label=Stars]").inner_text()
        check("+2 stars" in card and "You have 2. Next: any 10-star item, 8 more stars." in card, f"after an upload: the result page says what it earned: {card!r}".replace("\n", " "))
        check(balance(a_id) == 2 and sql(f"select kind, stars, week is not null from star_events where statement_id = '{s1}'") == [["statement", "2", "t"]], "driver A's first statement earned 2 stars, once")
        check("You get 1 star when they add their first statement." in await a.inner_text("main"), "the invite card on the result page uses A's own link and says what it earns")
        await look(a, "04-phone-result-stars", "[phone] result page with stars")
        await a.goto(BASE + "/me", wait_until="networkidle")
        check(await a.get_by_role("link", name=re.compile("Your stars")).count() == 1, "My pay links to the Stars page with the balance")

        # 4. Invites: B by A's link, C by A's code typed, and a wrong code.
        b = await context(browser, PHONE)
        b_id = await sign_up(b, link=f"{BASE}/?ref=invite.{a_code.lower()}")
        check(sql(f"select invited_by from drivers where id = '{b_id}'")[0][0] == a_id, "driver B signed up by A's link and is recorded as invited by A")
        label = sql(f"select source, coalesce(campaign, '-') from drivers where id = '{b_id}'")
        check(label == [["invite", "-"]], f"B's arrival is filed under invite, without A's code as a campaign: {label}")
        check(balance(a_id) == 2, "signing up alone earns the inviter nothing")
        await upload(b)
        check(balance(a_id) == 3 and balance(b_id) == 2, "B's first verified statement earns B 2 stars and A 1 star")

        c = await context(browser, SMALL)
        await sign_up(c, code="ZZZZZZ", expect_code_error=True)
        check("We couldn't find that invite code" in await c.inner_text(ALERT), "a wrong invite code is refused at sign-up, before a text is sent")
        await c.context.close()
        c = await context(browser, SMALL)
        c_id = await sign_up(c, code=f" {a_code[:3].lower()}-{a_code[3:].lower()} ")
        check(sql(f"select invited_by from drivers where id = '{c_id}'")[0][0] == a_id, "driver C typed A's code (lower case, with a dash) and is recorded as invited by A")
        await a.goto(BASE + "/stars", wait_until="networkidle")
        text = await a.inner_text("main")
        check("2 drivers have signed up with your link or code. 1 added a statement: 1 star for you." in text, "driver A sees counts of invites, with no names")
        check(not any(n in text for n in ("Blake", "Casey")), "the inviter is never shown who joined")

        # 5. The store.
        sql(f"insert into star_events (driver_id, kind, stars) values ('{a_id}', 'adjust', 22)")  # A now has 25
        await a.goto(BASE + "/stars/fair-haul-hat", wait_until="networkidle")
        check("The store isn't open yet" in await a.inner_text("main"), "store closed: an item's page says so and takes no order")
        await boss.goto(BASE + "/admin/stars", wait_until="networkidle")
        await boss.get_by_role("button", name="Open the store").click()
        await boss.get_by_text("The store is open").wait_for()
        check(sql("select value from settings where key = 'stars_store'") == [["on"]], "the owner opens the store")

        await a.goto(BASE + "/stars", wait_until="networkidle")
        text = await a.inner_text("main")
        links = await a.get_by_role("link", name=re.compile("Get it")).count()
        check(links == 11 and "Next: Bluetooth trucker headset, 5 more stars." in text, f"store open at 25 stars: 11 items can be had, and the 30-star one is named as next (links: {links})")
        await look(a, "05-phone-member-store", "[phone] Stars page with the store open")

        await a.get_by_role("link", name="Get it: FAIR HAUL trucker hat").click()
        await a.wait_for_url("**/stars/fair-haul-hat")
        check(await a.input_value("#name") == "Avery Stone Hale", "checkout starts with the driver's name on the package")
        drawn = await pictures(a, "main")
        src = await a.locator("main img").first.get_attribute("src")
        check(drawn == [True] and src == "/store/fair-haul-hat.svg", f"checkout shows the picture of the item being ordered ({src})")
        await a.get_by_role("button", name="Use 15 stars").click()
        await a.wait_for_selector(ALERT)
        errs = [await e.inner_text() for e in await a.locator("p.text-bad").all()]
        check(len(errs) == 4 and "Fix the lines marked in red above." in await a.inner_text(ALERT) and balance(a_id) == 25, f"an empty address is refused line by line and no stars are used ({len(errs)} lines)")
        await look(a, "06-phone-checkout-errors", "[phone] checkout with address errors")
        await a.fill("#line1", "14132 Sterling Dr")
        await a.fill("#city", "Orland Park")
        await a.select_option("#state", "IL")
        await a.fill("#zip", "60467")
        await a.get_by_role("button", name="Use 15 stars").click()
        await a.wait_for_url("**/stars?order=*")
        banner = await a.locator("div[role=status]").first.inner_text()
        check("is in." in banner and "FAIR HAUL trucker hat" in banner and "erase that address 60 days" in banner and balance(a_id) == 10, f"the order is placed, 15 stars are used, and the driver is told the address will be erased: {banner!r}")
        order = sql(f"select number, product_name, stars, status, ship_name, ship_line1, ship_city, ship_state, ship_zip from orders where driver_id = '{a_id}'")
        check(len(order) == 1 and order[0][1:] == ["FAIR HAUL trucker hat", "15", "placed", "Avery Stone Hale", "14132 Sterling Dr", "Orland Park", "IL", "60467"], f"the order holds the item and the address: {order}")
        await look(a, "07-phone-ordered", "[phone] Stars page after an order")

        # A sized item: gloves need a size.
        await a.goto(BASE + "/stars/work-gloves", wait_until="networkidle")
        check(await a.locator("#size").count() == 1, "an item with sizes asks for one")
        await a.select_option("#size", "XL")
        await a.fill("#line1", "PO Box 12")
        await a.fill("#city", "Joliet")
        await a.select_option("#state", "IL")
        await a.fill("#zip", "60431")
        await a.get_by_role("button", name="Use 10 stars").click()
        await a.wait_for_url("**/stars?order=*")
        check(balance(a_id) == 0 and sql(f"select size from orders where driver_id = '{a_id}' and product_name like 'Leather%'") == [["XL"]], "a second order with a size uses the last 10 stars")
        await a.goto(BASE + "/stars/tire-thumper", wait_until="networkidle")
        check("You need 10 more stars for this." in await a.inner_text("main"), "with 0 stars an item's page says how many are missing")

        # 6. The owner ships one order and cancels the other.
        await boss.goto(BASE + "/admin/stars", wait_until="networkidle")
        text = await boss.inner_text("main")
        check("FAIR HAUL trucker hat" in text and "14132 Sterling Dr" in text and "Orland Park, IL 60467" in text and "founding driver #1" in text, "owner page: the order shows with the address to ship to")
        src = await boss.locator("li.card", has_text="14132 Sterling Dr").locator("img").get_attribute("src")
        check(src == "/store/fair-haul-hat.svg", f"owner page: each order shows the picture of what to pack ({src})")
        await look(boss, "08-owner-orders", "[desktop] owner page with orders")
        hat = boss.locator("li.card", has_text="FAIR HAUL trucker hat").filter(has_text="14132 Sterling Dr")
        await hat.locator("input[name=tracking]").fill("9400 1112 0255 5555 0000 12")
        await hat.get_by_role("button", name="Mark shipped").click()
        await boss.wait_for_url("**/admin/stars?note=shipped")
        gloves = boss.locator("li.card", has_text="Leather-palm work gloves").filter(has_text="PO Box 12")
        await gloves.get_by_role("button", name="Cancel and give the stars back").click()
        await boss.wait_for_url("**/admin/stars?note=cancelled")
        check(balance(a_id) == 10 and sql(f"select status from orders where driver_id = '{a_id}' order by number") == [["shipped"], ["cancelled"]], "shipping keeps the stars spent; cancelling gives 10 back")
        await a.goto(BASE + "/stars", wait_until="networkidle")
        text = await a.inner_text("main")
        check("Shipped" in text and "Tracking 9400 1112 0255 5555 0000 12" in text and "Cancelled, stars returned" in text and "Order cancelled: Leather-palm work gloves" in text, "the driver sees the shipped order with tracking, the cancelled one, and the stars coming back")
        await look(a, "09-phone-orders-history", "[phone] orders and star history")

        # Stock: one left, then out.
        thumper = boss.locator("li.card", has=boss.locator("input[name=name][value='Tire thumper']"))
        await thumper.locator("input[name=stock]").fill("1")
        await thumper.get_by_role("button", name="Save").click()
        await boss.wait_for_url("**/admin/stars?note=saved")
        await a.goto(BASE + "/stars/tire-thumper", wait_until="networkidle")
        await a.fill("#line1", "1 Main St")
        await a.fill("#city", "Joliet")
        await a.select_option("#state", "IL")
        await a.fill("#zip", "60431")
        await a.get_by_role("button", name="Use 10 stars").click()
        await a.wait_for_url("**/stars?order=*")
        check("Out for now" in await a.locator("li.card", has_text="Tire thumper").inner_text(), "the last one on the shelf sells, and the item then shows as out")

        # 7. The address is erased 60 days after the order is closed.
        sql(f"update orders set closed_at = now() - interval '61 days' where driver_id = '{a_id}' and status = 'shipped'")
        await boss.goto(BASE + "/admin/stars", wait_until="networkidle")
        erased = sql(f"select ship_name, ship_line1, ship_city, ship_zip, address_erased_at is not null from orders where driver_id = '{a_id}' and status = 'shipped'")
        check(erased == [["", "", "", "", "t"]], f"61 days after shipping, the address is gone and the order line stays: {erased}")
        await boss.locator("summary", has_text="Shipped and cancelled orders").click()
        check("address erased" in await boss.inner_text("main"), "the owner page says the address was erased")

        # 8. The owner's review queue: stars follow what he decides, and only what he decides.
        d = await context(browser, PHONE)
        d_id = await sign_up(d)
        e = await context(browser, PHONE)
        e_id = await sign_up(e)  # the fifth sign-up from one network in a day: held for review
        held = sql(f"select status, founding_number is null from drivers where id = '{e_id}'")
        check(held == [["flagged", "t"]], f"the fifth sign-up from one network is held for review and is not a founding driver yet: {held}")
        await e.goto(BASE + "/stars", wait_until="networkidle")
        check("Your stars start as soon as your CDL check is done" in await e.inner_text("main"), "a driver in review is told their stars start after the check")
        s_e = await upload(e)
        check(await e.locator("section[aria-label=Stars]").count() == 0 and balance(e_id) == 0, "a held driver's statement earns nothing yet")

        s_c = await upload(c, held=True)  # C was invited by A; the name on this statement is not C's
        card = (await c.locator("section[aria-label=Stars]").inner_text()).replace("\n", " ")
        check("2 stars waiting" in card and "as soon as this statement has been checked" in card and balance(c_id) == 0, f"a statement held for review shows its stars as waiting: {card!r}")
        s_d = await upload(d, held=True)
        a_before = balance(a_id)

        await boss.goto(BASE + "/admin", wait_until="networkidle")
        text = await boss.inner_text("main")
        check("Drivers (1)" in text and "Statements (3)" in text, "the review queue lists the held driver and the three held statements")
        await look(boss, "11-owner-queue", "[desktop] review queue")

        c_card = queue_card(boss, "Statements", "CDL name: Casey Monroe Diaz")
        note = c_card.get_by_placeholder("Note (optional)")
        await note.fill("name is a nickname")
        await note.press("Enter")
        await boss.wait_for_timeout(900)
        check(sql(f"select status from statements where id = '{s_c}'") == [["flagged"]] and sql("select count(*) from review_actions")[0][0] == "0", "Enter in the note box decides nothing: a decision is always a click")

        await c_card.get_by_role("button", name="Approve").click()
        await c_card.wait_for(state="detached")
        check(sql(f"select status from statements where id = '{s_c}'") == [["verified"]], "Approve on a statement approves it")
        check(sql("select action, note from review_actions order by created_at desc limit 1") == [["approve", "name is a nickname"]], "the decision and the note are recorded as approve")
        check(balance(c_id) == 2 and balance(a_id) == a_before + 1, "the approved statement earns its 2 stars, and the driver who invited them gets 1")

        d_card = queue_card(boss, "Statements", "CDL name: Devon Price Ward")
        await d_card.get_by_role("button", name="Reject").click()
        await d_card.wait_for(state="detached")
        check(sql(f"select status from statements where id = '{s_d}'") == [["rejected"]] and balance(d_id) == 0, "Reject on a statement rejects it, and it earns nothing")

        e_card = queue_card(boss, "Drivers", "Ellis Grant Soto")
        await e_card.get_by_role("button", name="Approve").click()
        await e_card.wait_for(state="detached")
        now = sql(f"select status, founding_number from drivers where id = '{e_id}'")
        check(now == [["verified", "5"]], f"Approve on a held driver approves them and gives them the next founding number: {now}")
        check(sql(f"select status from statements where id = '{s_e}'") == [["verified"]] and balance(e_id) == 2, "the statement that was waiting on that driver now counts and earns its 2 stars")
        check("Nothing to review." in await boss.inner_text("main") and sql("select string_agg(action, ',' order by created_at) from review_actions") == [["approve,reject,approve"]], "the queue is empty and holds three decisions: approve, reject, approve")
        await e.goto(BASE + "/stars", wait_until="networkidle")
        check("Your stars" in await e.inner_text("main") and "Founding Driver #5" in (await e.inner_text("main")).replace("\n", " "), "the approved driver now has a Stars page")
        await a.goto(BASE + "/stars", wait_until="networkidle")
        check("2 drivers have signed up with your link or code. 2 added a statement: 2 stars for you." in await a.inner_text("main"), "driver A's invite count now shows both invited drivers who added a statement")

        # 9. Totals, then everything off again.
        await boss.goto(BASE + "/admin/stars", wait_until="networkidle")
        tiles = (await boss.locator("section", has_text="Where it stands").first.inner_text()).replace("\n", " ")
        owed = sql("select coalesce(sum(stars), 0) from star_events")[0][0]
        check("Founding drivers 5" in tiles and "995 spots left" in tiles and f"Stars owed {owed}" in tiles, f"owner totals add up: {tiles}")
        await look(boss, "10-owner-on", "[desktop] owner page, program on")
        await boss.get_by_role("button", name="Turn the program off").click()
        await boss.get_by_text("The star program is off").wait_for()
        check(status("/stars") == 404 and sql("select coalesce(sum(stars), 0) from star_events")[0][0] == owed, "turning the program off hides the pages; nobody's stars are deleted")
        check("The store is closed" in await boss.inner_text("main") and sql("select value from settings where key = 'stars_store'") == [["off"]], "turning the program off closes the store with it")
        await a.goto(BASE + f"/upload/{s1}/result", wait_until="networkidle")
        text = await a.inner_text("main")
        check(await a.locator("section[aria-label=Stars]").count() == 0 and "You get 1 star" not in text, "with the program off, a result page says nothing about stars")
        await browser.close()

    sql("delete from settings where key in ('stars_program', 'stars_store')")
    check(not console_errors, f"no console errors ({len(console_errors)}): {console_errors[:4]}")
    failed = [what for ok, what in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
