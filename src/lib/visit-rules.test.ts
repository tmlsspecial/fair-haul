import { describe, expect, it } from "vitest";
import {
  buildNumbers,
  firstDay,
  fromOurSite,
  isBot,
  keyFor,
  makeLimiter,
  pct,
  reportDay,
  windowDays,
  type DriverRow,
  type VisitRow,
} from "./visit-rules";

describe("reportDay", () => {
  it("uses the Central Time calendar day in winter (UTC-6)", () => {
    expect(reportDay(new Date("2026-11-30T05:59:59Z"))).toBe("2026-11-29");
    expect(reportDay(new Date("2026-11-30T06:00:00Z"))).toBe("2026-11-30");
  });

  it("uses the Central Time calendar day in summer (UTC-5)", () => {
    expect(reportDay(new Date("2026-07-01T04:59:59Z"))).toBe("2026-06-30");
    expect(reportDay(new Date("2026-07-01T05:00:00Z"))).toBe("2026-07-01");
  });
});

describe("firstDay", () => {
  const sundayEvening = new Date("2026-11-30T03:00:00Z"); // Sunday Nov 29, 9 pm in Chicago

  it("counts today as the last day of the window", () => {
    expect(firstDay(1, sundayEvening)).toBe("2026-11-29");
    expect(firstDay(7, sundayEvening)).toBe("2026-11-23");
    expect(firstDay(28, sundayEvening)).toBe("2026-11-02");
  });

  it("crosses a month and a year boundary", () => {
    expect(firstDay(7, new Date("2027-01-03T18:00:00Z"))).toBe("2026-12-28");
  });

  it("lists every day of the window, oldest first", () => {
    expect(windowDays(3, sundayEvening)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29"]);
  });
});

describe("isBot", () => {
  it("flags crawlers, link previewers, monitors and scripts", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36",
      "curl/8.5.0",
      "python-requests/2.32.3",
      "Mozilla/5.0 (compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)",
    ])
      expect(isBot(ua), ua).toBe(true);
  });

  it("treats a missing user agent as a bot", () => {
    expect(isBot("")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot(undefined)).toBe(true);
  });

  it("lets real phones and desktops through, including in-app browsers and CUBOT phones", () => {
    for (const ua of [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Linux; Android 14; SM-S918U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 Instagram 356.0.0.28.90",
      "Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 21) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    ])
      expect(isBot(ua), ua).toBe(false);
  });
});

describe("fromOurSite", () => {
  it("trusts the browser's own same-origin marker when it is sent", () => {
    expect(fromOurSite({ secFetchSite: "same-origin", origin: "https://evil.example", host: "fairhaul.test" })).toBe(true);
    expect(fromOurSite({ secFetchSite: "cross-site", origin: "https://fairhaul.test", host: "fairhaul.test" })).toBe(false);
    expect(fromOurSite({ secFetchSite: "same-site" })).toBe(false);
    expect(fromOurSite({ secFetchSite: "none" })).toBe(false);
  });

  it("falls back to comparing the Origin with the host on older browsers", () => {
    expect(fromOurSite({ origin: "https://fairhaul.test", host: "fairhaul.test" })).toBe(true);
    expect(fromOurSite({ origin: "https://fairhaul.test", host: "internal:8080", forwardedHost: "fairhaul.test" })).toBe(true);
    expect(fromOurSite({ origin: "http://localhost:3100", host: "localhost:3100" })).toBe(true);
    expect(fromOurSite({ origin: "https://evil.example", host: "fairhaul.test" })).toBe(false);
    expect(fromOurSite({ origin: "null", host: "fairhaul.test" })).toBe(false);
  });

  it("accepts a request that carries neither header", () => {
    expect(fromOurSite({ host: "fairhaul.test" })).toBe(true);
  });
});

describe("makeLimiter", () => {
  it("allows up to the limit in one window, then refuses until the next window", () => {
    const allow = makeLimiter(2, 1000);
    expect(allow(0)).toBe(true);
    expect(allow(10)).toBe(true);
    expect(allow(20)).toBe(false);
    expect(allow(999)).toBe(false);
    expect(allow(1000)).toBe(true);
  });
});

describe("keyFor", () => {
  const touch = { source: "flyer", campaign: "ta-joliet", landing: "/rankings" };

  it("keeps the label while the day has room, and always for a label already seen today", () => {
    expect(keyFor(touch, { exists: false, rowsToday: 10 }, 300)).toEqual(touch);
    expect(keyFor(touch, { exists: true, rowsToday: 300 }, 300)).toEqual(touch);
  });

  it("folds new labels into 'other' once the day is full, so junk links cannot grow the table without limit", () => {
    expect(keyFor(touch, { exists: false, rowsToday: 300 }, 300)).toEqual({ source: "other", campaign: "", landing: "/rankings" });
  });
});

describe("pct", () => {
  it("rounds to a whole percent", () => {
    expect(pct(1, 3)).toBe(33);
    expect(pct(2, 3)).toBe(67);
    expect(pct(0, 8)).toBe(0);
  });

  it("returns null when there is nothing to divide by, and never shows more than 100", () => {
    expect(pct(0, 0)).toBeNull();
    expect(pct(3, 0)).toBeNull();
    expect(pct(5, 4)).toBe(100);
  });
});

describe("buildNumbers", () => {
  const row = (over: Partial<VisitRow>): VisitRow => ({
    day: "2026-11-30",
    source: "direct",
    campaign: "",
    landing: "/",
    visits: 0,
    memberVisits: 0,
    signupViews: 0,
    codeRequests: 0,
    ...over,
  });
  const driver = (over: Partial<DriverRow>): DriverRow => ({ day: "2026-11-30", source: null, campaign: null, verified: false, statements: 0, ...over });

  const rows: VisitRow[] = [
    row({ source: "instagram", visits: 40, memberVisits: 4, signupViews: 12, codeRequests: 6 }),
    row({ source: "instagram", landing: "/rankings", visits: 10, signupViews: 2, codeRequests: 1 }),
    row({ source: "flyer", campaign: "ta-joliet", visits: 8, signupViews: 5, codeRequests: 4 }),
    row({ source: "direct", day: "2026-12-01", visits: 20, memberVisits: 15, signupViews: 1 }),
  ];
  const drivers: DriverRow[] = [
    driver({ source: "instagram", verified: true, statements: 2 }),
    driver({ source: "instagram", verified: true, statements: 1 }),
    driver({ source: "instagram" }),
    driver({ source: "flyer", campaign: "ta-joliet", verified: true, statements: 1, day: "2026-12-01" }),
    driver({ source: null, verified: false, statements: 0, day: "2026-12-01" }),
  ];
  const n = buildNumbers(rows, drivers, ["2026-11-30", "2026-12-01", "2026-12-02"]);

  it("separates visits by signed-in drivers from everyone else", () => {
    expect(n.memberVisits).toBe(19);
    expect(n.visits).toBe(40 - 4 + 10 + 8 + 20 - 15);
  });

  it("adds up each step of the sign-up path", () => {
    expect(n.signupViews).toBe(20);
    expect(n.codeRequests).toBe(11);
    expect(n.signups).toBe(5);
    expect(n.verified).toBe(3);
    expect(n.uploaded).toBe(3);
    expect(n.uploadedTwice).toBe(1);
  });

  it("groups by source, most sign-ups first, and files unlabeled sign-ups under 'unknown'", () => {
    expect(n.bySource.map((s) => s.source)).toEqual(["instagram", "flyer", "unknown", "direct"]);
    expect(n.bySource[0]).toEqual({ source: "instagram", visits: 46, signupViews: 14, codeRequests: 7, signups: 3, verified: 2, uploaded: 2 });
    expect(n.bySource[2]).toEqual({ source: "unknown", visits: 0, signupViews: 0, codeRequests: 0, signups: 1, verified: 0, uploaded: 0 });
  });

  it("lists only named campaigns", () => {
    expect(n.byCampaign).toEqual([{ source: "flyer", campaign: "ta-joliet", visits: 8, signups: 1 }]);
  });

  it("lists landing pages by visits", () => {
    expect(n.byLanding).toEqual([
      { landing: "/", visits: 49 },
      { landing: "/rankings", visits: 10 },
    ]);
  });

  it("gives one line per day in the window, zeros included, newest first", () => {
    expect(n.byDay).toEqual([
      { day: "2026-12-02", visits: 0, signupViews: 0, signups: 0 },
      { day: "2026-12-01", visits: 5, signupViews: 1, signups: 2 },
      { day: "2026-11-30", visits: 54, signupViews: 19, signups: 3 },
    ]);
  });

  it("reconciles: every breakdown adds back up to its total", () => {
    const sum = (list: { visits: number }[]) => list.reduce((a, b) => a + b.visits, 0);
    expect(sum(n.bySource)).toBe(n.visits);
    expect(sum(n.byLanding)).toBe(n.visits);
    expect(sum(n.byDay)).toBe(n.visits);
    expect(n.bySource.reduce((a, b) => a + b.signups, 0)).toBe(n.signups);
    expect(n.byDay.reduce((a, b) => a + b.signups, 0)).toBe(n.signups);
    expect(n.bySource.reduce((a, b) => a + b.signupViews, 0)).toBe(n.signupViews);
  });

  it("handles an empty window", () => {
    const empty = buildNumbers([], [], ["2026-11-30"]);
    expect(empty.visits).toBe(0);
    expect(empty.bySource).toEqual([]);
    expect(empty.byDay).toEqual([{ day: "2026-11-30", visits: 0, signupViews: 0, signups: 0 }]);
  });
});
