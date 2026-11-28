"""Summarize the walkthrough manifests: sideways scroll, console errors and axe findings. usage: python3 report.py ROOT [detail]"""
import collections, json, sys
root = sys.argv[1]; detail = len(sys.argv) > 2
skip = set()
for run in ["seeded", "empty"]:
    for size in ["desktop", "phone"]:
        try:
            m = json.load(open(f"{root}/{run}/{size}/manifest.json"))
        except Exception as e:
            print(run, size, "no manifest:", e); continue
        agg = collections.OrderedDict(); seen = set()
        hs = [(x["file"], x["hscroll_px"]) for x in m if x.get("hscroll_px")]
        errs = [x["file"] for x in m if x.get("console") and "not-found" not in x["file"] and "missing" not in x["file"]]
        for x in m:
            for v in (x.get("axe") or []):
                a = agg.setdefault((v["id"], v["impact"]), {"pages": 0, "nodes": 0, "ex": []})
                a["pages"] += 1; a["nodes"] += v["n"]
                for smp in v["sample"]:
                    if smp["t"] not in seen:
                        seen.add(smp["t"]); a["ex"].append((x["file"], smp["t"], smp["s"]))
        print(f"\n== {run}/{size}: {len(m)} states | sideways scroll: {hs or 'none'} | unexpected console errors: {errs or 'none'}")
        for (i, imp), a in sorted(agg.items(), key=lambda kv: -kv[1]["nodes"]):
            print(f"  {imp:9} {i:28} {a['nodes']:4} nodes on {a['pages']:2} states")
            if detail:
                for f, t, smry in a["ex"][:6]:
                    print(f"       {f[:30]:30} {t[:70]}\n            {smry[:200]}")
