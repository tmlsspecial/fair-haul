"""Walk every FAIR HAUL screen (logged out, sign-up, upload, signed in, admin) and screenshot it.

usage: python3 walk.py BASE_URL OUT_DIR ENV_FILE [desktop|phone|both] [--empty]

Runs against a LOCAL dev-mode server only (phone codes shown on screen, sample AI reads).
Writes OUT_DIR/<size>/<nn>-<name>.png (full page) and OUT_DIR/<size>/manifest.json with
console errors and axe-core accessibility findings for every captured state.
"""
import asyncio
import io
import json
import os
import random
import sys
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright, Page

BASE = sys.argv[1].rstrip("/")
OUT = Path(sys.argv[2])
ENV_FILE = Path(sys.argv[3])
WHICH = sys.argv[4] if len(sys.argv) > 4 and not sys.argv[4].startswith("--") else "both"
EMPTY = "--empty" in sys.argv  # database has no carriers: launch-day reality
# Optional accessibility checks: `npm i --no-save axe-core` in the repo root. Skipped when it isn't installed.
AXE = Path(__file__).resolve().parents[2] / "node_modules" / "axe-core" / "axe.min.js"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

assert "localhost" in BASE or "127.0.0.1" in BASE, "local servers only"

SIZES = {
    "desktop": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1, is_mobile=False, has_touch=False),
    "phone": dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
}

AXE_JS = """async () => {
  if (!window.axe) return null;
  const r = await axe.run(document, { resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length,
    sample: v.nodes.slice(0, 4).map(n => ({ t: n.target.join(' '), s: (n.failureSummary || '').replace(/\\s+/g, ' ').slice(0, 220) })) }));
}"""


def admin_password() -> str:
    for line in ENV_FILE.read_text().splitlines():
        if line.startswith("ADMIN_PASSWORD="):
            return line.split("=", 1)[1].strip()
    raise SystemExit("ADMIN_PASSWORD not in env file")


def png_bytes(w: int = 640, h: int = 420) -> bytes:
    """A unique image each call (uploads are de-duplicated by file hash)."""
    im = Image.frombytes("RGB", (w, h), random.randbytes(w * h * 3))
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return buf.getvalue()


class Walk:
    def __init__(self, page: Page, out: Path, size: str):
        self.page = page
        self.out = out
        self.size = size
        self.n = 0
        self.manifest: list[dict] = []
        self.console: list[str] = []
        page.on("pageerror", lambda e: self.console.append(f"pageerror: {e}"))
        page.on("console", lambda m: self.console.append(f"{m.type}: {m.text}") if m.type == "error" else None)

    async def settle(self):
        try:
            await self.page.wait_for_load_state("networkidle", timeout=8000)
        except Exception:
            pass
        await self.page.wait_for_timeout(350)

    async def shot(self, name: str, full: bool = True, axe: bool = True):
        await self.settle()
        self.n += 1
        height = await self.page.evaluate("document.documentElement.scrollHeight")
        vh = self.page.viewport_size["height"]
        if full and height > vh:  # walk the page so lazy sections mount
            for y in range(0, height, vh):
                await self.page.evaluate(f"window.scrollTo(0, {y})")
                await self.page.wait_for_timeout(90)
            await self.page.evaluate("window.scrollTo(0, 0)")
            await self.page.wait_for_timeout(200)
        path = self.out / f"{self.n:02d}-{name}.png"
        await self.page.screenshot(path=str(path), full_page=full)
        findings = None
        if axe:
            try:
                findings = await self.page.evaluate(AXE_JS)
            except Exception as e:  # noqa: BLE001
                findings = [{"id": "axe-failed", "impact": "n/a", "n": 0, "sample": [{"t": "", "s": str(e)[:200]}]}]
        overflow = await self.page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        entry = {"file": path.name, "name": name, "url": self.page.url.replace(BASE, ""), "height": height,
                 "hscroll_px": overflow, "console": self.console[:], "axe": findings}
        self.console.clear()
        self.manifest.append(entry)
        flag = "" if not overflow else f"  !! page scrolls sideways by {overflow}px"
        print(f"[{self.size}] {path.name:44} {entry['url']:38} h={height}{flag}")

    async def goto(self, path: str):
        await self.page.goto(BASE + path, wait_until="domcontentloaded")
        await self.settle()

    async def click_submit(self, text: str):
        await self.page.get_by_role("button", name=text, exact=False).first.click()

    # ---------- flows ----------

    async def logged_out(self):
        await self.goto("/")
        await self.shot("home-loggedout")
        if self.size == "phone":
            await self.page.locator("summary[aria-label='Menu']").click()
            await self.page.wait_for_timeout(250)
            await self.shot("home-menu-open", full=False)
            await self.page.locator("summary[aria-label='Menu']").click()
        # FAQ: open a second question
        await self.page.get_by_role("button", name="Can a carrier pay to rank higher?").click()
        await self.page.wait_for_timeout(500)
        el = self.page.locator("#faq")
        await el.scroll_into_view_if_needed()
        await self.shot("home-faq-second-open", full=False, axe=False)
        for path, name in [("/rankings", "rankings-locked"), ("/for-carriers", "for-carriers"), ("/privacy", "privacy"),
                           ("/terms", "terms"), ("/disputes", "disputes"), ("/signup?unlock=carrier", "signup-unlock-carrier"),
                           ("/signup/rejected", "signup-rejected"), ("/admin/login", "admin-login"),
                           ("/no-such-page", "not-found"), ("/search?q=freight", "search-loggedout-redirect"),
                           ("/carriers/900000001", "carrier-loggedout-redirect")]:
            await self.goto(path)
            await self.shot(name)

    async def signup(self, tag: str, name: str, equipment: str = "dry_van", capture: bool = True):
        p = self.page
        await self.goto("/signup")
        if capture:
            await self.shot(f"{tag}-signup-phone")
            await p.fill("#phone", "12345")
            await self.click_submit("Text me a code")
            await p.wait_for_selector("[role=alert]")
            await self.shot(f"{tag}-signup-phone-error")
        await p.fill("#phone", f"312555{random.randint(1000, 9999)}")
        await self.click_submit("Text me a code")
        await p.wait_for_url("**/signup/code")
        code = (await p.locator("strong.font-display").first.inner_text()).strip()
        if capture:
            await self.shot(f"{tag}-signup-code")
            await p.fill("#code", "000000" if code != "000000" else "111111")
            await self.click_submit("Continue")
            await p.wait_for_selector("[role=alert]")
            await self.shot(f"{tag}-signup-code-error")
        await p.fill("#code", code)
        await self.click_submit("Continue")
        await p.wait_for_url("**/signup/cdl")
        if capture:
            await self.shot(f"{tag}-signup-cdl")
        await p.set_input_files("#cdl", {"name": "cdl.png", "mimeType": "image/png", "buffer": png_bytes(640, 400)})
        if await p.locator("#devName").count():
            await p.fill("#devName", name)
        await p.check("input[name=consent]")
        if capture:
            await self.shot(f"{tag}-signup-cdl-filled")
            await self.pending_state("Verify my CDL", f"{tag}-signup-cdl-checking", "**/signup/equipment")
        else:
            await self.click_submit("Verify my CDL")
        await p.wait_for_url("**/signup/equipment")
        if capture:
            await self.shot(f"{tag}-signup-equipment")
        await p.locator(f"input[name=equipment][value={equipment}]").check(force=True)
        if capture:
            await self.shot(f"{tag}-signup-equipment-picked")
        await self.click_submit("Continue")
        await p.wait_for_url("**/signup/done")
        await self.shot(f"{tag}-signup-done")

    async def pending_state(self, button: str, name: str, then_url: str):
        """Hold the form's POST for a moment so the loading state can be captured."""
        p = self.page

        async def slow(route):
            if route.request.method == "POST":
                await asyncio.sleep(1.6)
            try:
                await route.continue_()
            except Exception:  # noqa: BLE001  (route already released)
                pass

        await p.route("**/*", slow)
        await self.click_submit(button)
        await p.wait_for_timeout(650)
        self.n += 1
        path = self.out / f"{self.n:02d}-{name}.png"
        await p.screenshot(path=str(path), full_page=False)
        print(f"[{self.size}] {path.name:44} (loading state)")
        self.manifest.append({"file": path.name, "name": name, "url": p.url.replace(BASE, ""), "loading": True})
        await p.wait_for_url(then_url)
        await p.wait_for_timeout(300)
        await p.unroute("**/*", slow)

    async def upload(self, tag: str, fix: bool = False, rate: bool = True, capture: bool = True):
        p = self.page
        await self.goto("/upload")
        if capture:
            await self.shot(f"{tag}-upload")
        await p.set_input_files("#statement", {"name": "settlement.png", "mimeType": "image/png", "buffer": png_bytes()})
        if capture:
            await self.shot(f"{tag}-upload-chosen")
            await self.pending_state("Upload and read it", f"{tag}-upload-reading", "**/confirm")
        else:
            await self.click_submit("Upload and read it")
        await p.wait_for_url("**/confirm")
        await self.shot(f"{tag}-confirm")
        if await p.locator("#carrierQuery").count():  # carrier not matched from the statement: the driver is asked who paid
            await p.wait_for_timeout(600)  # the number read from the statement is looked up as the step opens
            await self.shot(f"{tag}-confirm-who-paid")
            await p.fill("#carrierQuery", "900000001")
        if fix:
            await p.get_by_role("button", name="Fix something").click()
            await p.wait_for_timeout(200)
            await self.shot(f"{tag}-confirm-fixing")
            await p.fill("#net", "1612.40")
            await self.click_submit("Save and continue")
        else:
            await self.click_submit("Yes, that's right")
        await p.wait_for_url("**/rate")
        await self.shot(f"{tag}-rate")
        if rate:
            await self.click_submit("See how my pay compares")  # nothing answered yet: native validation or error
            await p.wait_for_timeout(300)
            for q, v in [("payAsPromised", "mostly"), ("homeTime", "yes"), ("detentionPay", "sometimes"), ("layoverPay", "no"), ("equipment", "good")]:
                await p.locator(f"input[name={q}][value={v}]").check(force=True)
            await self.shot(f"{tag}-rate-answered")
            await self.click_submit("See how my pay compares")
        else:
            await p.get_by_role("link", name="Skip for now").click()
        await p.wait_for_url("**/result")
        await self.shot(f"{tag}-result")

    async def signed_in(self, tag: str):
        pages = [("/", "home-signedin"), ("/rankings", "rankings"), ("/me", "me"), ("/upload", "upload-returning"),
                 ("/signup/equipment", "equipment-change"), ("/search?q=zzzz-no-such", "search-none"), ("/search", "search-blank"),
                 ("/carriers/123", "carrier-missing")]
        if not EMPTY:
            pages += [("/rankings?state=IL", "rankings-il"), ("/rankings?sort=home_time&equipment=reefer", "rankings-reefer-empty"),
                      ("/carriers/900000001", "carrier-ranked"), ("/carriers/900000011", "carrier-unranked"),
                      ("/search?q=freight", "search-results")]
        else:
            pages += [("/carriers/900000001", "carrier-first-statement")]
        for path, name in pages:
            await self.goto(path)
            await self.shot(f"{tag}-{name}")
        if self.size == "phone":
            await self.goto("/")
            await self.page.locator("summary[aria-label='Menu']").click()
            await self.page.wait_for_timeout(250)
            await self.shot(f"{tag}-home-menu-open", full=False, axe=False)

    async def duplicate_week(self, tag: str):
        """A second statement for the same carrier and pay week is refused at the confirm step."""
        p = self.page
        await self.goto("/upload")
        await p.set_input_files("#statement", {"name": "again.png", "mimeType": "image/png", "buffer": png_bytes()})
        await self.click_submit("Upload and read it")
        await p.wait_for_url("**/confirm")
        if await p.locator("#dot").count():
            await p.fill("#dot", "900000001")
        await self.click_submit("Yes, that's right")
        await p.wait_for_selector("[role=alert]")
        await self.shot(f"{tag}-confirm-refused-same-week")

    async def admin(self):
        p = self.page
        await self.goto("/admin/login")
        await p.fill("#password", "definitely-wrong")
        await self.click_submit("Log in")
        await p.wait_for_selector("[role=alert]")
        await self.shot("admin-login-error")
        await p.fill("#password", admin_password())
        await self.click_submit("Log in")
        await p.wait_for_url("**/admin")
        await self.shot("admin-queue")
        # The owner's Numbers page: visit and sign-up totals (empty on a fresh database, since this browser counts as a bot).
        await self.goto("/admin/numbers")
        await self.shot("admin-numbers")
        await self.goto("/admin/numbers?days=28")
        await self.shot("admin-numbers-28-days")
        # The owner's Stars page, as it ships: both switches off, the 12 items with their pictures and star prices.
        # (Everything a driver sees of the star program is walked by stars.py, which switches it on.)
        await self.goto("/admin/stars")
        await self.shot("admin-stars")


async def run(size: str):
    out = OUT / size
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.png"):
        old.unlink()
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=CHROME)

        async def new_walk(tag_ctx: str) -> Walk:
            ctx = await browser.new_context(reduced_motion="reduce", **SIZES[size])
            if AXE.exists():
                await ctx.add_init_script(path=str(AXE))
            w = Walk(await ctx.new_page(), out, size)
            w.ctx = ctx  # type: ignore[attr-defined]
            return w

        w = await new_walk("a")
        await w.logged_out()
        # Driver A: clean path. Verified driver, statement confirmed as read, all five questions answered.
        # A different name per screen size, so each size's Driver A is a clean first-time account.
        name = "John Robert Smith" if size == "desktop" else "Maria Elena Garcia"
        await w.signup("a", name)
        await w.upload("a")
        await w.signed_in("a")
        await w.duplicate_week("a")
        manifest, n = w.manifest, w.n
        await w.ctx.close()

        # Driver B: same name and state as A, so the account is held for review; fixes a number; skips rating.
        w = await new_walk("b")
        w.n, w.manifest = n, manifest
        await w.signup("b", name, equipment="reefer", capture=False)
        await w.upload("b", fix=True, rate=False, capture=False)
        await w.goto("/me")
        await w.shot("b-me-in-review")
        await w.goto("/")
        await w.shot("b-home-signedin-in-review")
        manifest, n = w.manifest, w.n
        await w.ctx.close()

        w = await new_walk("admin")
        w.n, w.manifest = n, manifest
        await w.admin()
        await w.ctx.close()
        await browser.close()

    (out / "manifest.json").write_text(json.dumps(w.manifest, indent=1))
    errs = [(m["file"], m["console"]) for m in w.manifest if m.get("console")]
    print(f"[{size}] {len(w.manifest)} states captured; console errors on {len(errs)} of them")
    for f, c in errs[:12]:
        print("   ", f, c[:3])


async def main():
    for size in (["desktop", "phone"] if WHICH == "both" else [WHICH]):
        await run(size)


if __name__ == "__main__":
    asyncio.run(main())
