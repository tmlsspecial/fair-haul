import { describe, expect, it } from "vitest";
import { addTouch, cleanLabel, firstTouch, forCounting, normalizeLanding, touchFrom } from "./visit-source";

const HOME = "https://fairhaul.test/";

describe("cleanLabel", () => {
  it("lowercases and keeps letters, digits, dots, dashes and underscores", () => {
    expect(cleanLabel("Instagram")).toBe("instagram");
    expect(cleanLabel("  TA Joliet  ")).toBe("ta-joliet");
    expect(cleanLabel("truckersreport.com")).toBe("truckersreport.com");
  });

  it("refuses anything that looks like an email address or a phone number", () => {
    expect(cleanLabel("mike@example.com")).toBe("");
    expect(cleanLabel("+1 (708) 555-0100")).toBe("");
    expect(cleanLabel("7085550100")).toBe("");
  });

  it("keeps dated labels and strips markup characters", () => {
    expect(cleanLabel("flyer-2026-12-01")).toBe("flyer-2026-12-01");
    expect(cleanLabel("<script>alert(1)</script>")).toBe("scriptalert1script");
    expect(cleanLabel("--..instagram..--")).toBe("instagram");
  });

  it("caps the length and returns an empty string when nothing usable is left", () => {
    expect(cleanLabel("a".repeat(90))).toHaveLength(40);
    expect(cleanLabel("!!!")).toBe("");
    expect(cleanLabel(undefined)).toBe("");
    expect(cleanLabel(null)).toBe("");
  });
});

describe("normalizeLanding", () => {
  it("keeps the known top-level pages", () => {
    expect(normalizeLanding("/")).toBe("/");
    expect(normalizeLanding("/rankings")).toBe("/rankings");
    expect(normalizeLanding("/for-carriers")).toBe("/for-carriers");
  });

  it("never keeps an id: carrier numbers and upload ids are replaced or cut", () => {
    expect(normalizeLanding("/carriers/1234567")).toBe("/carriers/:id");
    expect(normalizeLanding("/upload/2f1c6f0e-9d0b-4a55-8f0e-3c1d2b7a9e10/result")).toBe("/upload");
    expect(normalizeLanding("/signup/code")).toBe("/signup");
  });

  it("drops the query string and folds unknown pages into /other", () => {
    expect(normalizeLanding("/rankings?state=IL")).toBe("/rankings");
    expect(normalizeLanding("/wp-admin/setup.php")).toBe("/other");
    expect(normalizeLanding("")).toBe("/");
  });

  it("gives the same answer when run on its own output", () => {
    for (const p of ["/", "/carriers/:id", "/upload", "/other"]) expect(normalizeLanding(p)).toBe(p);
  });
});

describe("touchFrom", () => {
  it("cleans the three labels a form or a count request carries", () => {
    const sent: Record<string, unknown> = { src: "Instagram", cmp: "Bio Link", land: "/carriers/1234567?x=1" };
    expect(touchFrom((name) => sent[name])).toEqual({ source: "instagram", campaign: "bio-link", landing: "/carriers/:id" });
  });

  it("falls back to direct and the home page when nothing usable was sent", () => {
    expect(touchFrom(() => undefined)).toEqual({ source: "direct", campaign: "", landing: "/" });
    expect(touchFrom(() => 42)).toEqual({ source: "direct", campaign: "", landing: "/" });
    expect(touchFrom((name) => (name === "src" ? "mike@example.com" : null))).toEqual({ source: "direct", campaign: "", landing: "/" });
  });
});

describe("addTouch", () => {
  it("adds the labels to a form so the server can read them back", () => {
    const form = new FormData();
    form.set("phone", "7085550100");
    addTouch(form, { source: "flyer", campaign: "ta-joliet", landing: "/rankings" });
    expect(form.get("phone")).toBe("7085550100");
    expect(touchFrom((name) => form.get(name))).toEqual({ source: "flyer", campaign: "ta-joliet", landing: "/rankings" });
  });

  it("leaves the form alone when there is no visit note", () => {
    const form = addTouch(new FormData(), null);
    expect(form.has("src")).toBe(false);
  });
});

describe("firstTouch", () => {
  it("reads a ?ref= label, with an optional detail after a dot", () => {
    expect(firstTouch({ href: HOME + "?ref=instagram" })).toEqual({ source: "instagram", campaign: "", landing: "/" });
    expect(firstTouch({ href: HOME + "rankings?ref=flyer.ta-joliet" })).toEqual({
      source: "flyer",
      campaign: "ta-joliet",
      landing: "/rankings",
    });
  });

  it("reads standard utm tags, and they win over ?ref=", () => {
    expect(firstTouch({ href: HOME + "?utm_source=Facebook&utm_campaign=Dry%20Van%20Group&ref=instagram" })).toEqual({
      source: "facebook",
      campaign: "dry-van-group",
      landing: "/",
    });
  });

  it("names the big sites from the page that linked here", () => {
    const from = (referrer: string) => firstTouch({ href: HOME, referrer }).source;
    expect(from("https://l.instagram.com/?u=x")).toBe("instagram");
    expect(from("https://m.facebook.com/groups/1")).toBe("facebook");
    expect(from("https://www.google.com/")).toBe("google");
    expect(from("https://www.google.co.uk/search")).toBe("google");
    expect(from("https://t.co/abc")).toBe("x");
    expect(from("https://www.youtube.com/watch?v=1")).toBe("youtube");
    expect(from("https://old.reddit.com/r/Truckers")).toBe("reddit");
    expect(from("https://chatgpt.com/")).toBe("chatgpt");
  });

  it("uses the bare site name for any other site", () => {
    expect(firstTouch({ href: HOME, referrer: "https://www.truckersreport.com/forum/thread-1" }).source).toBe("truckersreport.com");
  });

  it("treats our own pages and a missing referrer as direct", () => {
    expect(firstTouch({ href: HOME + "rankings", referrer: "https://fairhaul.test/" }).source).toBe("direct");
    expect(firstTouch({ href: HOME }).source).toBe("direct");
    expect(firstTouch({ href: HOME, referrer: "not a url" }).source).toBe("direct");
  });

  it("recognizes a link opened inside the Instagram, Facebook or TikTok app, which sends no referrer", () => {
    const inApp = (userAgent: string) => firstTouch({ href: HOME, userAgent }).source;
    expect(inApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/22B83 Instagram 356.0.0.28.90")).toBe("instagram");
    expect(inApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/489.0.0.56.109;]")).toBe("facebook");
    expect(inApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 musical_ly_37.2.0 BytedanceWebview/d8a21c6")).toBe("tiktok");
    expect(inApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1")).toBe("direct");
  });

  it("uses the click id an app adds to the link when nothing else says where the visit came from", () => {
    expect(firstTouch({ href: HOME + "?igshid=abc" }).source).toBe("instagram");
    expect(firstTouch({ href: HOME + "?fbclid=abc" }).source).toBe("facebook");
    expect(firstTouch({ href: HOME + "?ttclid=abc" }).source).toBe("tiktok");
    expect(firstTouch({ href: HOME + "?gclid=abc" }).source).toBe("google");
  });

  it("falls back to direct on a label that cleans to nothing", () => {
    expect(firstTouch({ href: HOME + "?ref=%F0%9F%9A%9A" })).toEqual({ source: "direct", campaign: "", landing: "/" });
  });

  it("records the landing page as a pattern, never with an id", () => {
    expect(firstTouch({ href: HOME + "carriers/7654321?ref=invite" })).toEqual({ source: "invite", campaign: "", landing: "/carriers/:id" });
  });
});

describe("forCounting", () => {
  it("leaves a founding driver's invite code out of the counts: it credits a driver, it is not a campaign", () => {
    expect(forCounting({ source: "invite", campaign: "k7m2xq", landing: "/" })).toEqual({ source: "invite", campaign: "", landing: "/" });
    expect(forCounting(firstTouch({ href: "https://fairhaul.net/?ref=invite.K7M2XQ", referrer: "", userAgent: "" }))).toEqual({ source: "invite", campaign: "", landing: "/" });
  });
  it("keeps every other label as it is", () => {
    const flyer = { source: "flyer", campaign: "ta-joliet", landing: "/" };
    expect(forCounting(flyer)).toEqual(flyer);
    expect(forCounting({ source: "instagram", campaign: "k7m2xq", landing: "/" }).campaign).toBe("k7m2xq"); // code-shaped, but not an invite
    expect(forCounting({ source: "invite", campaign: "", landing: "/signup" })).toEqual({ source: "invite", campaign: "", landing: "/signup" });
    expect(forCounting({ source: "invite", campaign: "truck-stop-cards", landing: "/" }).campaign).toBe("truck-stop-cards"); // a real campaign under invite
  });
});
