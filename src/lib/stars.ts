/**
 * The star program's rules. Founding drivers (the first 1,000) earn stars for verified statements and for drivers
 * they bring in, and spend them on gear in the store.
 * Everything here is pure (no database, no network), so the rules can be tested on their own. The database work is
 * in star-program.ts.
 */

export const STARS = {
  /** Only the first 1,000 drivers whose CDL check passes are in the program. */
  founders: 1000,
  perStatement: 2,
  perInvite: 1,
  /** The lowest an item can cost, which makes it the fewest stars a driver can redeem. */
  minPrice: 10,
  /** A statement earns when its pay week ended at most this many days before it was uploaded (4 pay weeks). */
  recentDays: 28,
  /** A shipping address is erased this many days after its order is shipped or cancelled. */
  addressKeepDays: 60,
} as const;

const DAY = 86_400_000;
const utcDay = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** The calendar week (Monday to Sunday) a day falls in, written "2026-W48". A driver earns once per week. */
export function weekOf(day: string): string {
  const d = new Date(utcDay(day));
  // ISO 8601: the week belongs to the year its Thursday is in.
  const thursday = new Date(d.getTime() + (3 - ((d.getUTCDay() + 6) % 7)) * DAY);
  const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
  const week = Math.floor((thursday.getTime() - yearStart) / (7 * DAY)) + 1;
  return `${thursday.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export type Earns = { earns: true; week: string } | { earns: false; why: "not_verified" | "demo" | "no_pay_week" | "too_old" | "future" };

/**
 * Does this statement earn stars? Only a verified statement for a recent pay week does. Without the age limit a
 * driver could upload a year of old statements in one sitting, and the rankings only use the last 4 weeks anyway.
 * What the statement says (good pay or bad) and how the driver rated the carrier play no part.
 */
export function statementEarns(s: { status: string; isDemo: boolean; payPeriodEnd: string | null; uploadedAt: Date }): Earns {
  if (s.isDemo) return { earns: false, why: "demo" };
  if (s.status !== "verified") return { earns: false, why: "not_verified" };
  if (!s.payPeriodEnd) return { earns: false, why: "no_pay_week" };
  const age = Math.floor((s.uploadedAt.getTime() - utcDay(s.payPeriodEnd)) / DAY);
  if (age < -3) return { earns: false, why: "future" };
  if (age > STARS.recentDays) return { earns: false, why: "too_old" };
  return { earns: true, week: weekOf(s.payPeriodEnd) };
}

// Invite codes live in their own small file, because the visit counter in the browser reads them too.
export { makeInviteCode, cleanInviteCode, inviteLink, inviteFromVisit, inviteMessage } from "./invite-code";

/** Where we ship: the 50 states and Washington DC. */
const SHIP_TO = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" "),
);
export const SHIP_STATES = [...SHIP_TO].sort();

export type Address = { name: string; line1: string; line2: string | null; city: string; state: string; zip: string };
type AddressCheck = { ok: true; address: Address } | { ok: false; errors: Partial<Record<keyof Address, string>> };

const tidy = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

/** The shipping address typed at checkout. It is the only time the site asks where a driver lives. */
export function checkAddress(input: Partial<Record<keyof Address, unknown>>): AddressCheck {
  const a = { name: tidy(input.name), line1: tidy(input.line1), line2: tidy(input.line2), city: tidy(input.city), state: tidy(input.state).toUpperCase(), zip: tidy(input.zip) };
  const errors: Partial<Record<keyof Address, string>> = {};
  if (a.name.length < 2) errors.name = "Enter the name to put on the package.";
  else if (a.name.length > 60) errors.name = "That name is too long for a shipping label.";
  if (a.line1.length < 3) errors.line1 = "Enter the street address or PO box.";
  else if (a.line1.length > 80) errors.line1 = "That line is too long for a shipping label.";
  if (a.line2.length > 60) errors.line2 = "That line is too long for a shipping label.";
  if (a.city.length < 2) errors.city = "Enter the city.";
  else if (a.city.length > 40) errors.city = "That city name is too long.";
  if (!SHIP_TO.has(a.state)) errors.state = "Pick a state. We ship to the 50 states and Washington DC.";
  if (!/^\d{5}(-\d{4})?$/.test(a.zip)) errors.zip = "Enter a 5-digit ZIP code.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, address: { ...a, line2: a.line2 || null } };
}

/** A star price typed by the owner. Null = no price yet (the item cannot be shown). "bad" = not a price we accept. */
export function checkPrice(raw: string | number | null | undefined): number | null | "bad" {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  if (!/^\d{1,4}$/.test(text)) return "bad";
  const stars = Number(text);
  return stars >= STARS.minPrice && stars <= 5000 ? stars : "bad";
}

export type OrderBlock = "not_member" | "closed" | "unavailable" | "sold_out" | "size" | "short";

/** What stands between a driver and an item, if anything. Checked on the page and again when the order is placed. */
export function orderBlock(o: {
  member: boolean;
  storeOpen: boolean;
  active: boolean;
  price: number | null;
  stock: number | null;
  balance: number;
  sizes: string[];
  size: string | null;
}): OrderBlock | null {
  if (!o.member) return "not_member";
  if (!o.storeOpen) return "closed";
  if (!o.active || o.price === null || o.price < STARS.minPrice) return "unavailable";
  if (o.stock !== null && o.stock <= 0) return "sold_out";
  if (o.sizes.length && !(o.size && o.sizes.includes(o.size))) return "size";
  if (o.balance < o.price) return "short";
  return null;
}

/** The star price of the cheapest item this balance cannot buy yet: what a driver is working toward. */
export function nextReward(balance: number, prices: number[]): number | null {
  const ahead = prices.filter((p) => p > balance);
  return ahead.length ? Math.min(...ahead) : null;
}

/**
 * What a driver is working toward, in one line: "Next: any 10-star item, 8 more stars."
 * An item's name is used as the owner typed it. Null when nothing is out of reach (or there is no gear yet).
 */
export function nextLine(balance: number, gear: { name: string; stars: number }[]): string | null {
  const price = nextReward(balance, gear.map((g) => g.stars));
  if (price === null) return null;
  const at = gear.filter((g) => g.stars === price);
  const short = price - balance;
  return `Next: ${at.length > 1 ? `any ${price}-star item` : at[0].name}, ${short === 1 ? "1 more star" : `${short} more stars`}.`;
}

export type StarterProduct = { slug: string; name: string; blurb: string; kind: "tools" | "cab" | "load" | "wear"; stars: number; sizes?: string[]; photo: string };
const APPAREL = ["S", "M", "L", "XL", "2XL", "3XL"];
const item = (p: Omit<StarterProduct, "photo">): StarterProduct => ({ ...p, photo: `${p.slug}.svg` });

/**
 * The 12 items the owner picked on Nov 30, 2026, from 20 ideas, at the star prices he set the same morning.
 * He can change a price, the stock or the sizes in the owner page. (Not picked: 12-volt charger, storage clipboard,
 * glad hand lock, tumbler, shower bag, road atlas, lunch box oven, dash cam.)
 * Each has a picture in public/store, named after the item. They are drawings of the kind of item, not photos of a
 * particular product; a photo of the real item replaces one by putting the file there and storing its name.
 */
export const STARTER_PRODUCTS: StarterProduct[] = [
  item({ slug: "tire-thumper", stars: 10, name: "Tire thumper", blurb: "Check all 18 tires at every stop.", kind: "tools" }),
  item({ slug: "tire-gauge", stars: 10, name: "Dual-head tire pressure gauge", blurb: "Reaches the inside duals.", kind: "tools" }),
  item({ slug: "work-gloves", stars: 10, name: "Leather-palm work gloves", blurb: "For fueling, landing gear and pulling pins.", kind: "wear", sizes: ["M", "L", "XL", "2XL"] }),
  item({ slug: "hi-vis-vest", stars: 15, name: "Hi-vis vest", blurb: "Many shippers require one on the dock.", kind: "wear", sizes: ["M", "L", "XL", "2XL", "3XL"] }),
  item({ slug: "fair-haul-hat", stars: 15, name: "FAIR HAUL trucker hat", blurb: "Mesh back, snap closure, one size.", kind: "wear" }),
  item({ slug: "headlamp", stars: 20, name: "Rechargeable headlamp", blurb: "Hands-free pre-trips in the dark.", kind: "tools" }),
  item({ slug: "pin-puller", stars: 10, name: "Fifth-wheel pin puller", blurb: "No reaching under a greasy trailer.", kind: "tools" }),
  item({ slug: "e-track-straps", stars: 15, name: "E-track straps, 2-pack", blurb: "Load securement for dry van and reefer.", kind: "load" }),
  item({ slug: "ratchet-straps", stars: 15, name: "Ratchet straps, 2 in × 27 ft, 2-pack", blurb: "Flatbed straps with flat hooks.", kind: "load" }),
  item({ slug: "seat-cushion", stars: 20, name: "Memory-foam seat cushion", blurb: "For 11 hours a day in that seat.", kind: "cab" }),
  item({ slug: "founding-hoodie", stars: 20, name: "Founding Driver hoodie", blurb: "Only the first 1,000 drivers can ever get one.", kind: "wear", sizes: APPAREL }),
  item({ slug: "headset", stars: 30, name: "Bluetooth trucker headset", blurb: "Hands-free calls all day.", kind: "cab" }),
];

/** Where an item's picture is served from, given the file name stored with the item. Null = no usable picture. */
export function photoPath(photo: string | null | undefined): string | null {
  return photo && /^[a-z0-9][a-z0-9-]*\.(svg|png|jpg|webp)$/.test(photo) ? `/store/${photo}` : null;
}
