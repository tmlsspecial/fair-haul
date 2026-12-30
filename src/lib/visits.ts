import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Touch } from "./visit-source";
import { keyFor, makeLimiter, reportDay } from "./visit-rules";

/**
 * Visit counting, database side. Every write adds one to a daily total and nothing else:
 * no IP address, no cookie, no device details and no per-visitor row are stored.
 * Counting must never get in a visitor's way, so every failure here is logged and swallowed.
 */

type Counter = "visits" | "memberVisits" | "signupViews" | "codeRequests";

/** At most this many counts a minute reach the database. Real traffic sits far below it; a flood is dropped. */
const allow = makeLimiter(600, 60_000);

async function bump(touch: Touch, counters: Counter[]): Promise<void> {
  if (!allow()) return;
  try {
    const v = schema.visitDays;
    const day = reportDay();
    const [state] = await db
      .select({
        rowsToday: sql<number>`count(*)::int`,
        exists: sql<boolean>`coalesce(bool_or(${v.source} = ${touch.source} and ${v.campaign} = ${touch.campaign} and ${v.landing} = ${touch.landing}), false)`,
      })
      .from(v)
      .where(eq(v.day, day));
    const key = keyFor(touch, state);
    const one = (c: Counter) => (counters.includes(c) ? 1 : 0);
    await db
      .insert(v)
      .values({ day, ...key, visits: one("visits"), memberVisits: one("memberVisits"), signupViews: one("signupViews"), codeRequests: one("codeRequests") })
      .onConflictDoUpdate({
        target: [v.day, v.source, v.campaign, v.landing],
        set: {
          visits: sql`${v.visits} + ${one("visits")}`,
          memberVisits: sql`${v.memberVisits} + ${one("memberVisits")}`,
          signupViews: sql`${v.signupViews} + ${one("signupViews")}`,
          codeRequests: sql`${v.codeRequests} + ${one("codeRequests")}`,
        },
      });
  } catch (e) {
    console.error("Visit count failed", e);
  }
}

/** A browser tab opened the site. `member` is true when a signed-in driver came back. */
export const countVisit = (touch: Touch, member: boolean) => bump(touch, member ? ["visits", "memberVisits"] : ["visits"]);
/** That visit opened the sign-up page. */
export const countSignupView = (touch: Touch) => bump(touch, ["signupViews"]);
/** A phone number we have not seen before asked for a sign-in code. */
export const countCodeRequest = (touch: Touch) => bump(touch, ["codeRequests"]);
