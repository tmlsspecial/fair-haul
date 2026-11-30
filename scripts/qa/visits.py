"""End-to-end check of visit counting, against a LOCAL dev-mode server and its LOCAL database only.

usage: python3 visits.py BASE_URL OUT_DIR ENV_FILE

Drives a real browser through a tagged visit, the sign-up steps, a returning signed-in driver, an in-app
browser and the owner's Numbers page, and compares the stored daily totals with what should have been counted.
The bundled browser announces itself as HeadlessChrome, which the site rightly treats as a bot, so every
context here sends an ordinary phone or desktop user agent instead.
"""
import asyncio
import json
import os
import random
import subprocess
import sys
from pathlib import Path

from playwright.async_api import async_playwright, Page

BASE = sys.argv[1].rstrip("/")
OUT = Path(sys.argv[2])
ENV_FILE = Path(sys.argv[3])
AXE = Path(__file__).resolve().parents[2] / "node_modules" / "axe-core" / "axe.min.js"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

assert "localhost" in BASE or "127.0.0.1" in BASE, "local servers only"

ENV = dict(line.split("=", 1) for line in ENV_FILE.read_text().splitlines() if "=" in line and not line.startswith("#"))
DB = os.environ.get("DATABASE_URL") or ENV["DATABASE_URL"].strip()
assert "localhost" in DB or "127.0.0.1" in DB, "local database only"

PHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
INSTAGRAM_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 356.0.0.28.90"
PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
DESKTOP = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1, is_mobile=False, has_touch=False)

results: list[tuple[bool, str]] = []
console_errors: list[str] = []


def sql(query: str) -> list[list[str]]:
    out = subprocess.run(["psql", DB, "-At", "-F", "|", "-c", query], capture_output=True, text=True, check=True).stdout
    return [line.split("|") for line in out.splitlines() if line]


def counts(source: str, campaign: str, landing: str) -> dict[str, int]:
    rows = sql(
        "select coalesce(sum(visits),0), coalesce(sum(member_visits),0), coalesce(sum(signup_views),0), coalesce(sum(code_requests),0) "
        f"from visit_days where source = '{source}' and campaign = '{campaign}' and landing = '{landing}'"
    )
    v, m, s, c = (int(x) for x in rows[0])
    return {"visits": v, "member": m, "signup_views": s, "code_requests": c}


def check(ok: bool, what: str):
    results.append((ok, what))
    print(("PASS  " if ok else "FAIL  ") + what)


def watch(page: Page):
    page.on("console", lambda m: console_errors.append(f"{page.url}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: console_errors.append(f"{page.url}: {e}"))


async def counted(page: Page, action):
    """Run a navigation and wait for the count request it should send."""
    async with page.expect_response(lambda r: "/api/visit" in r.url, timeout=8000) as info:
        await action()
    return (await info.value).status


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sql("delete from visit_days")
    phone = f"312555{random.randint(1000, 9999)}"

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)

        # 1. A tagged link in an ordinary phone browser.
        ctx = await browser.new_context(user_agent=PHONE_UA, **PHONE)
        page = await ctx.new_page()
        watch(page)
        status = await counted(page, lambda: page.goto(BASE + "/?ref=flyer.ta-joliet", wait_until="domcontentloaded"))
        await page.wait_for_timeout(400)
        flyer = counts("flyer", "ta-joliet", "/")
        check(status == 204 and flyer == {"visits": 1, "member": 0, "signup_views": 0, "code_requests": 0}, f"tagged link counts one visit under flyer / ta-joliet: {flyer}")

        # 2. Looking around in the same tab is still one visit.
        await page.reload(wait_until="domcontentloaded")
        await page.goto(BASE + "/rankings", wait_until="domcontentloaded")
        await page.wait_for_timeout(700)
        check(counts("flyer", "ta-joliet", "/")["visits"] == 1 and sql("select coalesce(sum(visits),0) from visit_days")[0][0] == "1", "a reload and a second page in the same tab add nothing")

        # 3. Opening the sign-up page.
        await counted(page, lambda: page.goto(BASE + "/signup", wait_until="domcontentloaded"))
        await page.wait_for_timeout(400)
        check(counts("flyer", "ta-joliet", "/")["signup_views"] == 1, "opening sign-up counts once, under the label the visit arrived with")

        # 4. A new phone number asks for a code.
        await page.fill("#phone", phone)
        await page.get_by_role("button", name="Text me a code").click()
        await page.wait_for_url("**/signup/code")
        check(counts("flyer", "ta-joliet", "/")["code_requests"] == 1, "a new number asking for a code counts once")

        # 5. Verifying the phone creates the account with the label attached.
        code = (await page.locator("strong.font-display").first.inner_text()).strip()
        await page.fill("#code", code)
        await page.get_by_role("button", name="Continue").click()
        await page.wait_for_url("**/signup/cdl")
        driver = sql(f"select coalesce(source,''), coalesce(campaign,''), coalesce(landing,'') from drivers where phone = '+1{phone}'")
        check(driver == [["flyer", "ta-joliet", "/"]], f"the new account remembers how the driver arrived: {driver}")
        after_signup = counts("flyer", "ta-joliet", "/")
        check(after_signup == {"visits": 1, "member": 0, "signup_views": 1, "code_requests": 1}, f"sign-up steps did not count twice: {after_signup}")

        # 6. The same driver comes back in a new tab, already signed in.
        tab = await ctx.new_page()
        watch(tab)
        await counted(tab, lambda: tab.goto(BASE + "/", wait_until="domcontentloaded"))
        await tab.wait_for_timeout(400)
        back = counts("direct", "", "/")
        check(back["visits"] == 1 and back["member"] == 1, f"a signed-in driver's new tab counts as a returning visit: {back}")
        await ctx.close()

        # 7. A log-in with a number that already has an account is not a sign-up step.
        ctx = await browser.new_context(user_agent=PHONE_UA, **PHONE)
        page = await ctx.new_page()
        watch(page)
        await page.goto(BASE + "/signup", wait_until="domcontentloaded")
        await page.fill("#phone", phone)
        await page.get_by_role("button", name="Text me a code").click()
        await page.wait_for_url("**/signup/code")
        await page.wait_for_timeout(400)
        login = counts("direct", "", "/signup")
        check(login["visits"] == 1 and login["signup_views"] == 1 and login["code_requests"] == 0, f"a known number asking for a code is not counted as a sign-up step: {login}")
        await ctx.close()

        # 8. A link opened inside the Instagram app, with no tag and no referrer.
        ctx = await browser.new_context(user_agent=INSTAGRAM_UA, **PHONE)
        page = await ctx.new_page()
        watch(page)
        await counted(page, lambda: page.goto(BASE + "/", wait_until="domcontentloaded"))
        await page.wait_for_timeout(400)
        check(counts("instagram", "", "/")["visits"] == 1, "a link opened inside Instagram is filed under instagram")
        await ctx.close()

        # 8a. A founding driver's invite link. The six characters after "invite." are that driver's code, not a campaign.
        ctx = await browser.new_context(user_agent=PHONE_UA, **PHONE)
        page = await ctx.new_page()
        watch(page)
        await counted(page, lambda: page.goto(BASE + "/?ref=invite.k7m2xq", wait_until="domcontentloaded"))
        await page.wait_for_timeout(400)
        kept = await page.evaluate("window.localStorage.getItem('fh_invite')")
        check(counts("invite", "", "/")["visits"] == 1 and sql("select count(*) from visit_days where source = 'invite' and campaign <> ''")[0][0] == "0", "an invite link counts one visit under invite, with the driver's code left out of the totals")
        check(kept == "k7m2xq", f"the browser keeps the code so the driver can be credited at sign-up: {kept}")
        await ctx.close()

        # 8b. A script that fills in the sign-up form (it announces itself as HeadlessChrome) adds nothing.
        ctx = await browser.new_context(**PHONE)
        page = await ctx.new_page()
        watch(page)
        before_bot = sql("select coalesce(sum(visits),0), coalesce(sum(signup_views),0), coalesce(sum(code_requests),0) from visit_days")[0]
        await page.goto(BASE + "/signup", wait_until="domcontentloaded")
        await page.fill("#phone", f"312555{random.randint(1000, 9999)}")
        await page.get_by_role("button", name="Text me a code").click()
        await page.wait_for_url("**/signup/code")
        await page.wait_for_timeout(400)
        after_bot = sql("select coalesce(sum(visits),0), coalesce(sum(signup_views),0), coalesce(sum(code_requests),0) from visit_days")[0]
        check(after_bot == before_bot, f"a bot going through sign-up adds nothing: {before_bot} -> {after_bot}")
        await ctx.close()

        # 9. The owner: visits are left out while logged in, and the Numbers page shows the totals.
        password = ENV["ADMIN_PASSWORD"].strip()
        for size, ua, shape in (("phone", PHONE_UA, PHONE), ("desktop", DESKTOP_UA, DESKTOP)):
            ctx = await browser.new_context(user_agent=ua, reduced_motion="reduce", **shape)
            if AXE.exists():
                await ctx.add_init_script(path=str(AXE))
            page = await ctx.new_page()
            watch(page)
            await page.goto(BASE + "/admin/login", wait_until="domcontentloaded")
            await page.fill("#password", password)
            await page.get_by_role("button", name="Log in").click()
            await page.wait_for_url("**/admin")
            before = sql("select coalesce(sum(visits),0) from visit_days")[0][0]
            await page.goto(BASE + "/", wait_until="domcontentloaded")
            await page.wait_for_timeout(900)
            check(sql("select coalesce(sum(visits),0) from visit_days")[0][0] == before, f"[{size}] the owner's own visit is not counted")

            for days in (7, 28):
                await page.goto(BASE + f"/admin/numbers?days={days}", wait_until="networkidle")
                text = await page.inner_text("main")
                wide = await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1")
                check(not wide, f"[{size}] Numbers ({days} days) has no sideways scroll")
                check("flyer" in text and "Instagram" in text and "Today" in text, f"[{size}] Numbers ({days} days) lists the sources and today")
                if AXE.exists():
                    found = await page.evaluate("async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map(v => v.id + ' x' + v.nodes.length)")
                    check(not found, f"[{size}] Numbers ({days} days) accessibility findings: {found}")
                await page.screenshot(path=str(OUT / f"numbers-{size}-{days}d.png"), full_page=True)
            await page.goto(BASE + "/admin", wait_until="networkidle")
            await page.screenshot(path=str(OUT / f"admin-{size}.png"), full_page=True)
            await ctx.close()
        await browser.close()

    check(not console_errors, f"no console errors ({len(console_errors)}): {console_errors[:4]}")
    table = sql("select source, campaign, landing, visits, member_visits, signup_views, code_requests from visit_days order by source, landing")
    print(json.dumps(table))
    failed = [what for ok, what in results if not ok]
    print(f"{len(results) - len(failed)} of {len(results)} checks passed")
    sys.exit(1 if failed else 0)


asyncio.run(main())
