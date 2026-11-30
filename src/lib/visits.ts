import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Touch } from "./visit-source";
import { buildNumbers, keyFor, makeLimiter, reportDay, windowDays, REPORT_TZ, type DriverRow, type Numbers, type VisitRow } from "./visit-rules";

/**
 * Visit counting, database side. Every write adds one to a daily total and nothing else:
 * no IP address, no cookie, no device details and no per-visitor row are stored.
 * Counting must never get in a driver's way, so every failure here is logged and swallowed.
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

export type NumbersReport = Numbers & { days: string[]; countingSince: string | null };

/** Everything the owner's Numbers page shows for a window that ends today. Demo accounts are left out. */
export async function loadNumbers(days: number, now: Date = new Date()): Promise<NumbersReport> {
  const list = windowDays(days, now);
  const start = list[0];
  const v = schema.visitDays;
  const d = schema.drivers;
  const signupDay = sql<string>`(${d.createdAt} at time zone ${REPORT_TZ})::date`;

  const [rows, accounts, [first]] = await Promise.all([
    db.select().from(v).where(gte(v.day, start)),
    db
      .select({
        day: sql<string>`${signupDay}::text`,
        source: d.source,
        campaign: d.campaign,
        status: d.status,
        // Statements the driver confirmed that were not thrown out.
        statements: sql<number>`(select count(*)::int from statements s where s.driver_id = ${d.id} and s.status in ('verified', 'flagged'))`,
      })
      .from(d)
      .where(and(eq(d.isDemo, false), sql`${signupDay} >= ${start}::date`)),
    db.select({ day: sql<string | null>`min(${v.day})::text` }).from(v),
  ]);

  const visitRows: VisitRow[] = rows;
  const driverRows: DriverRow[] = accounts.map((a) => ({ day: a.day, source: a.source, campaign: a.campaign, verified: a.status === "verified", statements: a.statements }));
  return { ...buildNumbers(visitRows, driverRows, list), days: list, countingSince: first?.day ?? null };
}
