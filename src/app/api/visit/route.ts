import { getSession } from "@/lib/session";
import { forCounting, touchFrom } from "@/lib/visit-source";
import { fromOurSite, isBot } from "@/lib/visit-rules";
import { countSignupView, countVisit } from "@/lib/visits";

export const dynamic = "force-dynamic";

/** Always the same empty answer, counted or not, so the reply says nothing about what was kept. */
const done = () => new Response(null, { status: 204 });

/**
 * Adds one to today's visit totals. Called once per browser tab by components/visit-tracker.tsx.
 * It keeps a count and three short labels (how the visit arrived, an optional detail, the kind of page it
 * started on). It stores no IP address, sets no cookie and keeps nothing about the device.
 */
export async function POST(req: Request) {
  const h = req.headers;
  if (isBot(h.get("user-agent"))) return done();
  if (!fromOurSite({ secFetchSite: h.get("sec-fetch-site"), origin: h.get("origin"), host: h.get("host"), forwardedHost: h.get("x-forwarded-host") })) return done();

  let sent: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 400) return done();
    sent = JSON.parse(text);
  } catch {
    return done();
  }
  if (!sent || typeof sent !== "object") return done();
  if (sent.e !== "visit_started" && sent.e !== "signup_viewed") return done();

  // The owner's own visits don't count on a browser that is logged in to the review queue.
  const session = await getSession();
  if (session.admin) return done();

  const touch = forCounting(touchFrom((name) => sent[name]));
  if (sent.e === "visit_started") await countVisit(touch, Boolean(session.driverId));
  else await countSignupView(touch);
  return done();
}
