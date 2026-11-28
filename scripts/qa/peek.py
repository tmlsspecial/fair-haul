"""Sign a fresh driver in (local dev mode), upload one statement, then screenshot the given paths at phone and desktop size.

usage: python3 peek.py BASE_URL OUT_DIR ENV_FILE path [path ...]
"""
import asyncio
import sys

PATHS = sys.argv[4:]
sys.argv = sys.argv[:4] + ["both"]
import walk  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402


CHROME = walk.CHROME


async def main():
    out = walk.OUT
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        for size in ("phone", "desktop"):
            ctx = await b.new_context(reduced_motion="reduce", **walk.SIZES[size])
            if walk.AXE.exists():
                await ctx.add_init_script(path=str(walk.AXE))
            w = walk.Walk(await ctx.new_page(), out, size)
            await w.signup("p", f"Peek Driver {size.title()}", capture=False)
            await w.upload("p", capture=False)
            for path in PATHS:
                await w.goto(path)
                name = (path.strip("/").replace("/", "_").replace("?", "_").replace("=", "-") or "home") + f"--{size}"
                await w.shot(name)
                for v in (w.manifest[-1].get("axe") or []):
                    print("   axe:", v["id"], v["impact"], v["n"], (v["sample"] or [{}])[0].get("t", "")[:70])
            await ctx.close()
        await b.close()


asyncio.run(main())
