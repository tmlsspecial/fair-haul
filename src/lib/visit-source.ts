/**
 * Where a visit came from and where it landed. Pure functions, shared by the browser and the server.
 * Nothing here identifies a person: a visit is described by an arrival label ("instagram"), an optional
 * detail ("ta-joliet") and the kind of page it started on ("/rankings").
 */

import { cleanInviteCode } from "./invite-code";

export type Touch = { source: string; campaign: string; landing: string };

/**
 * The labels as they are stored. A founding driver's invite link carries that driver's personal code where a
 * campaign name would go. The code is there to credit the driver, so it is left out of anything that is counted
 * or kept as a label: otherwise every driver's code would become its own "campaign" in the totals.
 */
export function forCounting(touch: Touch): Touch {
  return touch.source === "invite" && cleanInviteCode(touch.campaign) ? { ...touch, campaign: "" } : touch;
}

/**
 * A short, safe label: lowercase letters, digits, dots, dashes and underscores.
 * Anything shaped like an email address or a phone number is refused outright, so a mistyped link
 * can never put someone's contact details into the counts.
 */
export function cleanLabel(value: unknown, max = 40): string {
  if (typeof value !== "string") return "";
  if (value.includes("@")) return "";
  if ((value.match(/\d/g) ?? []).length >= 10) return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]/g, "")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, max);
}

const PAGES = new Set(["rankings", "search", "carriers", "signup", "upload", "me", "for-carriers", "terms", "privacy", "disputes"]);

/** The kind of page a visit started on. Carrier numbers and upload ids are never kept. */
export function normalizeLanding(path: string): string {
  const [first, second] = path.split(/[?#]/)[0].split("/").filter(Boolean);
  if (!first) return "/";
  if (!PAGES.has(first)) return "/other";
  return first === "carriers" && second ? "/carriers/:id" : `/${first}`;
}

/** The three labels as a form or a count request carries them (src, cmp, land), made safe to store. */
export function touchFrom(read: (name: "src" | "cmp" | "land") => unknown): Touch {
  const land = read("land");
  return {
    source: cleanLabel(read("src")) || "direct",
    campaign: cleanLabel(read("cmp")),
    landing: normalizeLanding(typeof land === "string" ? land : ""),
  };
}

/** Puts the labels on a form that is about to be sent. With no visit note, the form goes out untouched. */
export function addTouch(form: FormData, touch: Touch | null): FormData {
  if (!touch) return form;
  form.set("src", touch.source);
  form.set("cmp", touch.campaign);
  form.set("land", touch.landing);
  return form;
}

/** Sites that send most links, matched on the end of the referring host. */
const SITES: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(twitter\.com|x\.com)$|^t\.co$/, "x"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "linkedin"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)yahoo\.com$/, "yahoo"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "chatgpt"],
  [/(^|\.)perplexity\.ai$/, "perplexity"],
  [/(^|\.)claude\.ai$/, "claude"],
];

/** Apps that open links in their own browser and send no referrer. */
const APPS: [RegExp, string][] = [
  [/Instagram/, "instagram"],
  [/FBAN|FBAV|FB_IAB/, "facebook"],
  [/TikTok|musical_ly|BytedanceWebview/i, "tiktok"],
];

/** Click ids that apps add to outgoing links. */
const CLICK_IDS: [string, string][] = [
  ["igshid", "instagram"],
  ["fbclid", "facebook"],
  ["ttclid", "tiktok"],
  ["gclid", "google"],
];

function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Where this visit came from, most reliable signal first:
 * a tag on the link (utm_source, then ?ref=), the site that linked here, the app the link was opened in,
 * a click id, and otherwise "direct".
 */
export function firstTouch(input: { href: string; referrer?: string; userAgent?: string }): Touch {
  let url: URL;
  try {
    url = new URL(input.href);
  } catch {
    return { source: "direct", campaign: "", landing: "/" };
  }
  const q = url.searchParams;
  const landing = normalizeLanding(url.pathname);

  const utm = cleanLabel(q.get("utm_source"));
  if (utm) return { source: utm, campaign: cleanLabel(q.get("utm_campaign")), landing };

  const ref = q.get("ref") ?? "";
  const dot = ref.indexOf(".");
  const refSource = cleanLabel(dot === -1 ? ref : ref.slice(0, dot));
  if (refSource) return { source: refSource, campaign: dot === -1 ? "" : cleanLabel(ref.slice(dot + 1)), landing };

  const from = hostOf(input.referrer);
  if (from && from !== url.hostname.toLowerCase()) {
    const known = SITES.find(([pattern]) => pattern.test(from));
    const source = known ? known[1] : cleanLabel(from.replace(/^www\./, ""));
    if (source) return { source, campaign: "", landing };
  }

  const app = APPS.find(([pattern]) => pattern.test(input.userAgent ?? ""));
  if (app) return { source: app[1], campaign: "", landing };

  const click = CLICK_IDS.find(([param]) => q.has(param));
  if (click) return { source: click[1], campaign: "", landing };

  return { source: "direct", campaign: "", landing };
}
