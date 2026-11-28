"""Targeted probes that screenshots alone don't answer. usage: python3 probe.py BASE_URL OUT_DIR"""
import asyncio
import os
import sys
from pathlib import Path

from playwright.async_api import async_playwright

BASE, OUT = sys.argv[1].rstrip("/"), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)

HERO_STATE = """() => {
  const q = s => document.querySelector(s);
  const vis = el => el ? getComputedStyle(el).visibility + '/' + getComputedStyle(el).opacity : 'missing';
  return { h1: vis(q('.hero-intro h1')), cta: vis(q('.hero-intro [data-intro] a')), sub: vis(q('.hero-intro p[data-intro]')) };
}"""


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)

        # 1. Hero with motion on: how long is the headline hidden, and does it ever fail to show?
        ctx = await b.new_context(**PHONE)  # motion: no-preference
        p = await ctx.new_page()
        await p.goto(BASE + "/", wait_until="commit")
        for ms in (150, 500, 1000, 2000, 3500):
            await p.wait_for_timeout(ms - (0 if ms == 150 else [150, 500, 1000, 2000][[500, 1000, 2000, 3500].index(ms)]))
            print(f"hero @~{ms}ms:", await p.evaluate(HERO_STATE))
        await p.screenshot(path=str(OUT / "hero-motion-3500ms.png"))
        await ctx.close()

        # 2. Hero when the JavaScript never arrives (bad signal): is the headline and button stuck invisible?
        ctx = await b.new_context(**PHONE)
        p = await ctx.new_page()
        await p.route("**/*.js", lambda r: r.abort())
        await p.goto(BASE + "/", wait_until="commit")
        await p.wait_for_timeout(4500)
        print("hero with scripts blocked @4.5s:", await p.evaluate(HERO_STATE))
        await p.screenshot(path=str(OUT / "hero-no-js.png"))
        await ctx.close()

        # 3. Phone menu: does it close after tapping an in-page link?
        ctx = await b.new_context(reduced_motion="reduce", **PHONE)
        p = await ctx.new_page()
        await p.goto(BASE + "/", wait_until="networkidle")
        await p.locator("summary[aria-label='Menu']").click()
        await p.get_by_role("navigation", name="Main").get_by_role("link", name="How it works").last.click()
        await p.wait_for_timeout(900)
        print("menu still open after tapping 'How it works':", await p.evaluate("document.querySelector('header details').open"),
              "| scrollY:", await p.evaluate("Math.round(scrollY)"))
        await p.screenshot(path=str(OUT / "menu-after-anchor.png"))
        await ctx.close()

        # 4. Tap-target sizes on phone for the links and buttons drivers use
        ctx = await b.new_context(reduced_motion="reduce", **PHONE)
        p = await ctx.new_page()
        await p.goto(BASE + "/", wait_until="networkidle")
        # The height that counts is the area a finger can hit: the element's box plus any enlarged hit area
        # (the `.tap` class adds one with an ::after that reaches past the text).
        small = await p.evaluate("""() => [...document.querySelectorAll('a, button, summary, select, input, [role=button]')]
          .map(e => {
            const r = e.getBoundingClientRect();
            const a = getComputedStyle(e, '::after');
            const grown = a.content !== 'none' && a.position === 'absolute' ? -(parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0) : 0;
            return { e, r, h: r.height + Math.max(0, grown) };
          })
          .filter(x => x.r.width > 0 && x.r.height > 0 && x.h < 40 && x.e.tagName !== 'path')
          .map(x => `${Math.round(x.h)}px  <${x.e.tagName.toLowerCase()}> ${(x.e.innerText || x.e.getAttribute('aria-label') || '').trim().slice(0, 34)}`)""")
        print(f"home: {len(small)} tap targets with a hit area under 40px tall{', e.g.:' if small else ''}")
        for s in small[:14]:
            print("   ", s)
        await ctx.close()
        await b.close()


asyncio.run(main())
