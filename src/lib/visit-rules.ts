/**
 * Rules for counting visits and adding them up. Pure functions: no database, no request objects.
 * Days are calendar days in the owner's time zone, so "today" on the Numbers page matches the clock on the wall.
 */

import type { Touch } from "./visit-source";

export const REPORT_TZ = "America/Chicago";

export type VisitRow = Touch & { day: string; visits: number; memberVisits: number; signupViews: number; codeRequests: number };
export type DriverRow = { day: string; source: string | null; campaign: string | null; verified: boolean; statements: number };

export type SourceLine = { source: string; visits: number; signupViews: number; codeRequests: number; signups: number; verified: number; uploaded: number };

export type Numbers = {
  /** Visits by people who were not signed in. */
  visits: number;
  /** Visits by drivers who were already signed in. */
  memberVisits: number;
  signupViews: number;
  codeRequests: number;
  /** New driver accounts (phone verified). */
  signups: number;
  /** Of those accounts: CDL verified. */
  verified: number;
  /** Of those accounts: at least one statement confirmed. */
  uploaded: number;
  /** Of those accounts: two or more statements confirmed. */
  uploadedTwice: number;
  bySource: SourceLine[];
  byCampaign: { source: string; campaign: string; visits: number; signups: number }[];
  byLanding: { landing: string; visits: number }[];
  byDay: { day: string; visits: number; signupViews: number; signups: number }[];
};

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: REPORT_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

/** The calendar day (YYYY-MM-DD) in the reporting time zone. */
export function reportDay(at: Date = new Date()): string {
  return dayFormat.format(at);
}

/** Every day of a window that ends today, oldest first. */
export function windowDays(days: number, now: Date = new Date()): string[] {
  const [y, m, d] = reportDay(now).split("-").map(Number);
  const last = Date.UTC(y, m - 1, d);
  return Array.from({ length: days }, (_, i) => new Date(last - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** The first day of a window that ends today. A 7-day window on a Sunday starts the Monday before. */
export function firstDay(days: number, now: Date = new Date()): string {
  return windowDays(days, now)[0];
}

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|monitor|uptime|headless|lighthouse|pingdom|curl|wget|python|httpclient|axios|node-fetch|go-http|scrapy|phantom|puppeteer|playwright/i;

/** True for crawlers, link previewers, monitors and scripts, and for requests with no user agent at all. */
export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  // CUBOT is a phone brand whose name happens to contain "bot".
  return BOT.test(userAgent.replace(/cubot/gi, ""));
}

/**
 * Did this count request come from one of our own pages?
 * Browsers mark that themselves (Sec-Fetch-Site). Older ones only send Origin, so that is compared with the host.
 * A request with neither header is let through: it cannot be told apart from an old browser, and all it can do is add one.
 */
export function fromOurSite(h: { secFetchSite?: string | null; origin?: string | null; host?: string | null; forwardedHost?: string | null }): boolean {
  if (h.secFetchSite) return h.secFetchSite === "same-origin";
  if (!h.origin) return true;
  try {
    const from = new URL(h.origin).host.toLowerCase();
    return from === h.host?.toLowerCase() || from === h.forwardedHost?.toLowerCase();
  } catch {
    return false;
  }
}

/** Allows `max` calls per window, then refuses until the next window starts. Keeps a flood from reaching the database. */
export function makeLimiter(max: number, windowMs: number): (now?: number) => boolean {
  let windowStart = -Infinity;
  let used = 0;
  return (now = Date.now()) => {
    if (now - windowStart >= windowMs) {
      windowStart = now;
      used = 0;
    }
    return ++used <= max;
  };
}

/**
 * The row a count goes to. Labels come from links anyone can write, so once a day already has `cap` different
 * rows, new labels are folded into "other" and the table cannot be grown without limit.
 */
export function keyFor(touch: Touch, state: { exists: boolean; rowsToday: number }, cap = 300): Touch {
  return state.exists || state.rowsToday < cap ? touch : { source: "other", campaign: "", landing: touch.landing };
}

/** A whole-number percent, or null when there is nothing to divide by. Never more than 100. */
export function pct(part: number, whole: number): number | null {
  return whole > 0 ? Math.min(100, Math.round((100 * part) / whole)) : null;
}

/** Adds daily visit rows and new driver accounts up into the Numbers page: totals, then the same totals split four ways. */
export function buildNumbers(rows: VisitRow[], drivers: DriverRow[], days: string[]): Numbers {
  const sources = new Map<string, SourceLine>();
  const campaigns = new Map<string, { source: string; campaign: string; visits: number; signups: number }>();
  const landings = new Map<string, number>();
  const byDay = new Map(days.map((day) => [day, { day, visits: 0, signupViews: 0, signups: 0 }]));

  const sourceLine = (source: string) => {
    let line = sources.get(source);
    if (!line) sources.set(source, (line = { source, visits: 0, signupViews: 0, codeRequests: 0, signups: 0, verified: 0, uploaded: 0 }));
    return line;
  };
  const campaignLine = (source: string, campaign: string) => {
    const key = `${source} ${campaign}`;
    let line = campaigns.get(key);
    if (!line) campaigns.set(key, (line = { source, campaign, visits: 0, signups: 0 }));
    return line;
  };

  const total = { visits: 0, memberVisits: 0, signupViews: 0, codeRequests: 0, signups: 0, verified: 0, uploaded: 0, uploadedTwice: 0 };

  for (const r of rows) {
    const fresh = Math.max(0, r.visits - r.memberVisits);
    total.visits += fresh;
    total.memberVisits += r.memberVisits;
    total.signupViews += r.signupViews;
    total.codeRequests += r.codeRequests;

    const s = sourceLine(r.source);
    s.visits += fresh;
    s.signupViews += r.signupViews;
    s.codeRequests += r.codeRequests;
    if (r.campaign) campaignLine(r.source, r.campaign).visits += fresh;
    landings.set(r.landing, (landings.get(r.landing) ?? 0) + fresh);

    const d = byDay.get(r.day);
    if (d) {
      d.visits += fresh;
      d.signupViews += r.signupViews;
    }
  }

  for (const d of drivers) {
    const uploaded = d.statements >= 1;
    total.signups += 1;
    total.verified += d.verified ? 1 : 0;
    total.uploaded += uploaded ? 1 : 0;
    total.uploadedTwice += d.statements >= 2 ? 1 : 0;

    const s = sourceLine(d.source || "unknown");
    s.signups += 1;
    s.verified += d.verified ? 1 : 0;
    s.uploaded += uploaded ? 1 : 0;
    if (d.source && d.campaign) campaignLine(d.source, d.campaign).signups += 1;

    const day = byDay.get(d.day);
    if (day) day.signups += 1;
  }

  return {
    ...total,
    bySource: [...sources.values()].sort((a, b) => b.signups - a.signups || b.visits - a.visits || a.source.localeCompare(b.source)),
    byCampaign: [...campaigns.values()].sort((a, b) => b.signups - a.signups || b.visits - a.visits || a.campaign.localeCompare(b.campaign)),
    byLanding: [...landings.entries()]
      .map(([landing, visits]) => ({ landing, visits }))
      .filter((l) => l.visits > 0)
      .sort((a, b) => b.visits - a.visits || a.landing.localeCompare(b.landing)),
    byDay: [...byDay.values()].sort((a, b) => b.day.localeCompare(a.day)),
  };
}
