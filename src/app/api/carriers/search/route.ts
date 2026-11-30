import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { findCarriers } from "@/lib/fmcsa";
import { makeKeyedLimiter } from "@/lib/carrier-search";
import { makeLimiter } from "@/lib/visit-rules";

/**
 * GET /api/carriers/search?q=…  The carrier finder on the statement step: name, MC number or USDOT number in,
 * a short list of matching carriers out. Signed-in drivers only.
 *
 * A person looking for their own carrier needs a handful of tries. The limits only stop a script from using
 * the site to pull FMCSA's list, which would use up the allowance that every driver's lookup shares.
 */
const perDriver = makeKeyedLimiter(20, 60_000);
const everyone = makeLimiter(240, 60_000);

export async function GET(request: Request) {
  const session = await getSession();
  if (!session.driverId) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  if (!perDriver(session.driverId) || !everyone()) return NextResponse.json({ error: "slow_down" }, { status: 429 });

  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 80);
  return NextResponse.json(await findCarriers(q), { headers: { "Cache-Control": "private, no-store" } });
}
