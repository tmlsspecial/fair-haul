import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  STARTER_PRODUCTS,
  photoPath,
  inviteMessage,
  STARS,
  statementEarns,
  weekOf,
  makeInviteCode,
  cleanInviteCode,
  inviteLink,
  inviteFromVisit,
  checkAddress,
  checkPrice,
  orderBlock,
  nextReward,
  nextLine,
} from "./stars";

const at = (iso: string) => new Date(iso);

describe("the numbers the owner set", () => {
  it("2 stars a statement, 1 an invite, 10 to redeem, first 1,000 drivers, last 4 pay weeks", () => {
    expect(STARS).toMatchObject({ perStatement: 2, perInvite: 1, minPrice: 10, founders: 1000, recentDays: 28 });
  });
});

describe("statementEarns", () => {
  const base = { status: "verified", isDemo: false, payPeriodEnd: "2026-11-25", uploadedAt: at("2026-11-30T15:00:00Z") };
  it("pays for a verified statement from a recent pay week, and says which week it was", () => {
    expect(statementEarns(base)).toEqual({ earns: true, week: "2026-W48" });
  });
  it("pays up to 28 days after the pay week ended, and not a day more", () => {
    expect(statementEarns({ ...base, payPeriodEnd: "2026-11-02" })).toMatchObject({ earns: true });
    expect(statementEarns({ ...base, payPeriodEnd: "2026-11-01" })).toEqual({ earns: false, why: "too_old" });
    expect(statementEarns({ ...base, payPeriodEnd: "2025-11-25" })).toEqual({ earns: false, why: "too_old" });
  });
  it("pays nothing until the statement is verified", () => {
    for (const status of ["pending_confirm", "flagged", "rejected"]) expect(statementEarns({ ...base, status }), status).toEqual({ earns: false, why: "not_verified" });
  });
  it("pays nothing for demo data, a missing pay week or a pay week that has not happened", () => {
    expect(statementEarns({ ...base, isDemo: true })).toEqual({ earns: false, why: "demo" });
    expect(statementEarns({ ...base, payPeriodEnd: null })).toEqual({ earns: false, why: "no_pay_week" });
    expect(statementEarns({ ...base, payPeriodEnd: "2026-12-10" })).toEqual({ earns: false, why: "future" });
  });
  it("allows a pay week that ends a day or two after the upload (a statement issued early)", () => {
    expect(statementEarns({ ...base, payPeriodEnd: "2026-12-02" })).toMatchObject({ earns: true });
  });
});

describe("weekOf", () => {
  it("puts Monday to Sunday in one week", () => {
    expect(weekOf("2026-11-23")).toBe("2026-W48");
    expect(weekOf("2026-11-28")).toBe("2026-W48");
    expect(weekOf("2026-11-29")).toBe("2026-W48");
    expect(weekOf("2026-11-30")).toBe("2026-W49");
  });
  it("gets the year right around New Year", () => {
    expect(weekOf("2026-01-01")).toBe("2026-W01");
    expect(weekOf("2027-01-01")).toBe("2026-W53");
    expect(weekOf("2027-01-04")).toBe("2027-W01");
  });
});

describe("invite codes", () => {
  it("are six characters with no look-alikes (no O, 0, I, 1 or L)", () => {
    for (let seed = 0; seed < 40; seed++) {
      const code = makeInviteCode(Uint8Array.from({ length: 6 }, (_, i) => (seed * 37 + i * 91) % 256));
      expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    }
    expect(makeInviteCode(new Uint8Array([0, 1, 2, 3, 4, 5]))).toBe("ABCDEF");
  });
  it("are read however a friend types them", () => {
    for (const typed of ["K7M2XQ", "k7m2xq", " k7m-2xq ", "K7M 2XQ", "fh-k7m2xq".slice(3)]) expect(cleanInviteCode(typed), typed).toBe("K7M2XQ");
  });
  it("are refused when they cannot be a code", () => {
    for (const typed of ["", "   ", "K7M2X", "K7M2XQQ", "K7M2XO", "K7M2X0", "K7M2X1", "hello!", null, undefined]) expect(cleanInviteCode(typed), String(typed)).toBeNull();
  });
  it("make a link that the visit counter already understands", () => {
    expect(inviteLink("https://fairhaul.net", "K7M2XQ")).toBe("https://fairhaul.net/?ref=invite.k7m2xq");
  });
  it("are found in the label a visit arrived with", () => {
    expect(inviteFromVisit("invite", "k7m2xq")).toBe("K7M2XQ");
    expect(inviteFromVisit("invite", "")).toBeNull(); // the old shared link, the same for everyone
    expect(inviteFromVisit("invite", null)).toBeNull();
    expect(inviteFromVisit("instagram", "k7m2xq")).toBeNull();
    expect(inviteFromVisit(null, null)).toBeNull();
  });
});

describe("checkAddress", () => {
  const good = { name: " Sam  Driver ", line1: "14132 Sterling Dr", line2: "", city: "Orland Park", state: "il", zip: "60467" };
  it("accepts a US address and tidies it", () => {
    expect(checkAddress(good)).toEqual({
      ok: true,
      address: { name: "Sam Driver", line1: "14132 Sterling Dr", line2: null, city: "Orland Park", state: "IL", zip: "60467" },
    });
    expect(checkAddress({ ...good, line2: "Unit 70", zip: "60467-1419" })).toMatchObject({ ok: true, address: { line2: "Unit 70", zip: "60467-1419" } });
    expect(checkAddress({ ...good, line1: "PO Box 12", state: "DC" })).toMatchObject({ ok: true });
  });
  it("says which line is wrong", () => {
    const bad = checkAddress({ name: "S", line1: "", line2: "", city: "", state: "XX", zip: "6046" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["city", "line1", "name", "state", "zip"]);
  });
  it("refuses a line that is far too long, and a state we do not ship to", () => {
    expect(checkAddress({ ...good, line1: "x".repeat(90) })).toMatchObject({ ok: false, errors: { line1: expect.any(String) } });
    expect(checkAddress({ ...good, state: "PR" })).toMatchObject({ ok: false, errors: { state: expect.any(String) } });
    expect(checkAddress({ ...good, state: "ON" })).toMatchObject({ ok: false });
  });
  it("takes missing fields as empty", () => {
    expect(checkAddress({})).toMatchObject({ ok: false });
  });
});

describe("checkPrice", () => {
  it("takes a whole number of stars, 10 or more", () => {
    expect(checkPrice("15")).toBe(15);
    expect(checkPrice(" 10 ")).toBe(10);
    expect(checkPrice(40)).toBe(40);
  });
  it("takes an empty box as no price yet", () => {
    expect(checkPrice("")).toBeNull();
    expect(checkPrice(null)).toBeNull();
  });
  it("refuses anything under 10, fractions, words and silly numbers", () => {
    for (const raw of ["9", "0", "-5", "10.5", "ten", "5001"]) expect(checkPrice(raw), raw).toBe("bad");
  });
});

describe("orderBlock", () => {
  const ok = { member: true, storeOpen: true, active: true, price: 16 as number | null, stock: null as number | null, balance: 16, sizes: [] as string[], size: null as string | null };
  it("lets a member with enough stars order", () => {
    expect(orderBlock(ok)).toBeNull();
    expect(orderBlock({ ...ok, stock: 1, balance: 99 })).toBeNull();
    expect(orderBlock({ ...ok, sizes: ["M", "L"], size: "L" })).toBeNull();
  });
  it("names the one thing in the way", () => {
    expect(orderBlock({ ...ok, member: false })).toBe("not_member");
    expect(orderBlock({ ...ok, storeOpen: false })).toBe("closed");
    expect(orderBlock({ ...ok, active: false })).toBe("unavailable");
    expect(orderBlock({ ...ok, price: null })).toBe("unavailable");
    expect(orderBlock({ ...ok, price: 9 })).toBe("unavailable"); // under the minimum: never sold
    expect(orderBlock({ ...ok, stock: 0 })).toBe("sold_out");
    expect(orderBlock({ ...ok, sizes: ["M", "L"], size: null })).toBe("size");
    expect(orderBlock({ ...ok, sizes: ["M", "L"], size: "XS" })).toBe("size");
    expect(orderBlock({ ...ok, balance: 15 })).toBe("short");
  });
});

describe("nextReward", () => {
  it("is the cheapest item the driver cannot afford yet", () => {
    expect(nextReward(6, [16, 10, 40])).toBe(10);
    expect(nextReward(10, [10, 16, 40])).toBe(16);
    expect(nextReward(50, [10, 16, 40])).toBeNull();
    expect(nextReward(0, [])).toBeNull();
  });
});

describe("nextLine", () => {
  const gear = [
    { name: "Tire thumper", stars: 10 },
    { name: "Dual-head tire pressure gauge", stars: 10 },
    { name: "FAIR HAUL trucker hat", stars: 15 },
    { name: "Bluetooth trucker headset", stars: 30 },
  ];
  it("names the price when several items share it", () => {
    expect(nextLine(2, gear)).toBe("Next: any 10-star item, 8 more stars.");
    expect(nextLine(0, gear)).toBe("Next: any 10-star item, 10 more stars.");
  });
  it("names the item as the owner typed it when it is the only one at that price", () => {
    expect(nextLine(10, gear)).toBe("Next: FAIR HAUL trucker hat, 5 more stars.");
    expect(nextLine(29, gear)).toBe("Next: Bluetooth trucker headset, 1 more star.");
  });
  it("has nothing to say when everything is within reach, or there is no gear", () => {
    expect(nextLine(30, gear)).toBeNull();
    expect(nextLine(0, [])).toBeNull();
  });
});

describe("the 12 items the owner picked", () => {
  it("cost what he said: 10, 15, 20 and 30 stars", () => {
    const at = (stars: number) => STARTER_PRODUCTS.filter((p) => p.stars === stars).map((p) => p.slug).sort();
    expect(at(10)).toEqual(["pin-puller", "tire-gauge", "tire-thumper", "work-gloves"]);
    expect(at(15)).toEqual(["e-track-straps", "fair-haul-hat", "hi-vis-vest", "ratchet-straps"]);
    expect(at(20)).toEqual(["founding-hoodie", "headlamp", "seat-cushion"]);
    expect(at(30)).toEqual(["headset"]);
    expect(STARTER_PRODUCTS).toHaveLength(12);
  });
  it("each have a picture, and the file is really there", () => {
    for (const p of STARTER_PRODUCTS) {
      expect(p.photo, p.slug).toBe(`${p.slug}.svg`);
      expect(existsSync(join(process.cwd(), "public", "store", p.photo)), `public/store/${p.photo}`).toBe(true);
    }
  });
});

describe("photoPath", () => {
  it("turns a stored file name into the address of the picture", () => {
    expect(photoPath("tire-thumper.svg")).toBe("/store/tire-thumper.svg");
    expect(photoPath("headset-2.jpg")).toBe("/store/headset-2.jpg");
  });
  it("gives nothing for an item with no picture, or a name that is not a plain picture file", () => {
    for (const bad of [null, undefined, "", "../secret.svg", "a/b.png", "http://x.test/a.png", "hat.svg?x=1", "Hat Photo.png", "hat.exe", ".svg"]) expect(photoPath(bad), String(bad)).toBeNull();
  });
});

describe("inviteMessage (the text a driver sends with an invite)", () => {
  const link = "https://fairhaul.net/?ref=invite.k7m2xq";
  it("says the sender gets a star when the link earns one, and ends with the link", () => {
    const text = inviteMessage({ link, rewarded: true });
    expect(text).toContain("I get a star toward free gear if you add a statement.");
    expect(text.endsWith(link)).toBe(true);
    expect(inviteMessage({ link, carrier: "GHI FREIGHT LLC", rewarded: true })).toContain("to see if GHI FREIGHT LLC pays fair.");
  });
  it("says nothing about stars when the link earns none (the program is off, or the sender is not a founding driver)", () => {
    expect(inviteMessage({ link: "https://fairhaul.net/?ref=invite", carrier: "GHI FREIGHT LLC", rewarded: false })).toBe(
      "I put my settlement on FAIR HAUL to see if GHI FREIGHT LLC pays fair. It's free and your name is never shown. Takes 30 seconds: https://fairhaul.net/?ref=invite",
    );
  });
});
