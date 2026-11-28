"""Run the Impeccable design detector on every rendered screen, signed-in ones included.

usage: python3 detect.py BASE_URL OUT_DIR ENV_FILE [desktop|phone|both]

The detector's deeper rules (contrast, line length, nested cards, tiny text) need a rendered page, and the
signed-in screens need a session, so this signs a fresh driver in on a LOCAL dev-mode server, opens each
screen in Chrome and lets the detector read the open page through Chrome's local DevTools port.
Needs the Impeccable skill's helper (`.claude/skills/impeccable/scripts/impeccable`, fetched on first use).
Writes OUT_DIR/impeccable-<size>.json and prints one line per finding.
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

WHICH = sys.argv[4] if len(sys.argv) > 4 else "both"
sys.argv = sys.argv[:4] + ["both"]
import walk  # noqa: E402  (reads BASE, OUT and ENV_FILE from sys.argv)
from playwright.async_api import async_playwright  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
DETECTOR = REPO / ".claude" / "skills" / "impeccable" / "scripts" / "impeccable"
PORT = 9333
HOST = walk.BASE.split("//", 1)[1]

LOGGED_OUT = ["/", "/rankings", "/for-carriers", "/privacy", "/terms", "/disputes", "/signup", "/admin/login", "/no-such-page"]
SIGNED_IN = ["/", "/rankings", "/rankings?state=IL", "/rankings?sort=home_time&equipment=reefer", "/me", "/upload",
             "/signup/equipment", "/search", "/search?q=freight", "/search?q=zzzz-no-such",
             "/carriers/900000001", "/carriers/900000011", "/carriers/123"]


def scan(label: str, found: list[dict]) -> None:
    """Ask the detector to read the page that is open right now."""
    r = subprocess.run([str(DETECTOR), "detect", "--json", "--cdp", str(PORT), "--target", HOST],
                       cwd=REPO, capture_output=True, text=True, timeout=120)
    try:
        items = json.loads(r.stdout or "[]")
    except json.JSONDecodeError:
        items = [{"antipattern": "detector-failed", "severity": "n/a", "snippet": (r.stderr or r.stdout)[:200]}]
    for x in items:
        found.append({"screen": label, "rule": x.get("antipattern"), "severity": x.get("severity"),
                      "what": x.get("snippet"), "where": x.get("selector", "")})
    primary = sum(1 for x in items if x.get("severity") != "advisory")
    print(f"   {label:46} {primary} finding(s), {len(items) - primary} advisory")


async def run(size: str) -> list[dict]:
    found: list[dict] = []
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=walk.CHROME, args=[f"--remote-debugging-port={PORT}"])
        ctx = await b.new_context(reduced_motion="reduce", **walk.SIZES[size])
        w = walk.Walk(await ctx.new_page(), walk.OUT / f"detect-{size}", size)
        w.out.mkdir(parents=True, exist_ok=True)
        p = w.page

        async def see(path: str | None, label: str) -> None:
            if path is not None:
                await w.goto(path)
            await w.settle()
            scan(f"{size} {label}", found)

        for path in LOGGED_OUT:
            await see(path, f"(logged out) {path}")

        # Sign-up, one screen at a time
        await w.goto("/signup")
        await p.fill("#phone", f"312555{walk.random.randint(1000, 9999)}")
        await w.click_submit("Text me a code")
        await p.wait_for_url("**/signup/code")
        code = (await p.locator("strong.font-display").first.inner_text()).strip()
        await see(None, "sign-up: code")
        await p.fill("#code", code)
        await w.click_submit("Continue")
        await p.wait_for_url("**/signup/cdl")
        await see(None, "sign-up: CDL photo")
        await p.set_input_files("#cdl", {"name": "cdl.png", "mimeType": "image/png", "buffer": walk.png_bytes(640, 400)})
        if await p.locator("#devName").count():
            await p.fill("#devName", f"Detector Driver {size.title()}")
        await p.check("input[name=consent]")
        await w.click_submit("Verify my CDL")
        await p.wait_for_url("**/signup/equipment")
        await p.locator("input[name=equipment][value=dry_van]").check(force=True)
        await see(None, "sign-up: equipment picked")
        await w.click_submit("Continue")
        await p.wait_for_url("**/signup/done")
        await see(None, "sign-up: done")

        # Upload, confirm, rate, result
        await w.goto("/upload")
        await p.set_input_files("#statement", {"name": "settlement.png", "mimeType": "image/png", "buffer": walk.png_bytes()})
        await w.click_submit("Upload and read it")
        await p.wait_for_url("**/confirm")
        await see(None, "upload: confirm")
        if await p.locator("#dot").count():
            await p.fill("#dot", "900000001")
        await p.get_by_role("button", name="Fix something").click()
        await see(None, "upload: confirm, fixing")
        await p.get_by_role("button", name="Never mind, it was right").click()
        await w.click_submit("Yes, that's right")
        await p.wait_for_url("**/rate")
        for q, v in [("payAsPromised", "mostly"), ("homeTime", "yes"), ("detentionPay", "sometimes"), ("layoverPay", "no"), ("equipment", "good")]:
            await p.locator(f"input[name={q}][value={v}]").check(force=True)
        await see(None, "upload: rating answered")
        await w.click_submit("See how my pay compares")
        await p.wait_for_url("**/result")
        await see(None, "upload: result")

        for path in SIGNED_IN:
            await see(path, f"(signed in) {path}")

        # Owner review queue
        await w.goto("/admin/login")
        await p.fill("#password", walk.admin_password())
        await w.click_submit("Log in")
        await p.wait_for_url("**/admin")
        await see(None, "owner review queue")

        await ctx.close()
        await b.close()
    (walk.OUT / f"impeccable-{size}.json").write_text(json.dumps(found, indent=1))
    return found


async def main() -> None:
    walk.OUT.mkdir(parents=True, exist_ok=True)
    for size in (["desktop", "phone"] if WHICH == "both" else [WHICH]):
        print(f"== {size}")
        found = await run(size)
        seen = set()
        for f in found:
            key = (f["rule"], f["what"], f["where"])
            if f["severity"] == "advisory" or key in seen:
                continue
            seen.add(key)
            print(f"  [{f['rule']}] {f['screen']}: {f['what']}  {f['where'][:90]}")


asyncio.run(main())
