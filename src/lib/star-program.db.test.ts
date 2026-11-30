import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  awardForStatement,
  balanceOf,
  cancelOrder,
  ensureCatalog,
  eraseOldAddresses,
  inviterFor,
  joinProgram,
  memberView,
  placeOrder,
  shipOrder,
  spotsLeft,
  starSwitches,
  starTotals,
  statementStars,
  storeProducts,
  switchProgram,
  switchStore,
  takeBackForStatement,
} from "./star-program";
import { STARS } from "./stars";
import { foundingNumber } from "./data";

/**
 * The star ledger against a real database. These only run through `sh scripts/qa/db-tests.sh`, which gives them
 * a throwaway local database; a plain `npm test` skips them.
 */
const ready = process.env.FAIRHAUL_DB_TESTS === "1" && /@(localhost|127\.0\.0\.1):/.test(process.env.DATABASE_URL ?? "");
const suite = ready ? describe : describe.skip;

const { drivers, statements, carriers, orders, products, starEvents } = schema;
const DAY = 86_400_000;
const dayString = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY).toISOString().slice(0, 10);
let seq = 0;
let carrierId = "";

async function newDriver(over: Partial<typeof drivers.$inferInsert> = {}) {
  seq++;
  const [d] = await db.insert(drivers).values({ phone: `+1555000${String(seq).padStart(4, "0")}`, legalName: `Test Driver ${seq}`, status: "verified", verifiedAt: new Date(), ...over }).returning();
  return d;
}
/** A statement whose pay week ended `weeksAgo` weeks before today's week, so each one lands in its own calendar week. */
async function newStatement(driverId: string, weeksAgo = 0, over: Partial<typeof statements.$inferInsert> = {}) {
  seq++;
  const [s] = await db.insert(statements).values({ driverId, carrierId, fileHash: `hash-${seq}-${Math.random()}`, payPeriodEnd: dayString(weeksAgo * 7 + 1), status: "verified", netCents: 150_000, ...over }).returning();
  return s;
}
const address = { name: "Test Driver", line1: "1 Main St", line2: null, city: "Joliet", state: "IL", zip: "60431" };
const give = (driverId: string, stars: number) => db.insert(starEvents).values({ driverId, kind: "adjust", stars });

suite("the star ledger", () => {
  beforeAll(async () => {
    const [c] = await db.insert(carriers).values({ dot: "990000001", legalName: "TEST CARRIER LLC", nameKey: "test carrier" }).returning();
    carrierId = c.id;
    await ensureCatalog();
  });
  afterAll(async () => {
    await db.$client.end();
  });

  it("gives nothing while the program is off, but founding numbers are still handed out", async () => {
    expect(await starSwitches()).toEqual({ program: false, store: false });
    expect(await starTotals()).toMatchObject({ members: 0, spotsLeft: 1000, given: 0, spent: 0, owed: 0, openOrders: 0 }); // "spent: 0", not "-0"
    const d = await newDriver();
    expect(await joinProgram(d.id)).toBe(1);
    const s = await newStatement(d.id);
    await awardForStatement(s.id);
    expect(await balanceOf(d.id)).toBe(0);
  });

  it("turning the program on pays for recent statements that were already verified", async () => {
    const before = await newDriver({ verifiedAt: new Date(Date.now() - DAY) });
    const s = await newStatement(before.id);
    await switchProgram(true);
    expect((await starSwitches()).program).toBe(true);
    expect(await balanceOf(before.id)).toBe(STARS.perStatement);
    expect(await statementStars(s.id)).toEqual({ earned: 2 });
    const [again] = await db.select().from(drivers).where(eq(drivers.id, before.id));
    expect(again.foundingNumber).toBeGreaterThan(0);
    expect(again.inviteCode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });

  it("turning the program on does not reach back past the last 4 pay weeks", async () => {
    await switchProgram(false);
    const veteran = await newDriver({ verifiedAt: new Date(Date.now() - 90 * DAY) });
    // Uploaded two months ago, the day after that pay week ended: recent then, old now.
    const stale = await newStatement(veteran.id, 0, { payPeriodEnd: dayString(61), createdAt: new Date(Date.now() - 60 * DAY) });
    const fresh = await newStatement(veteran.id, 1);
    await switchProgram(true);
    expect(await statementStars(fresh.id)).toEqual({ earned: 2 });
    expect(await balanceOf(veteran.id)).toBe(STARS.perStatement);
    const [paid] = await db.select().from(starEvents).where(eq(starEvents.statementId, stale.id));
    expect(paid).toBeUndefined();
  });

  it("gives a driver who was numbered before invite codes existed a code, and leaves the number alone", async () => {
    const d = await newDriver();
    const next = STARS.founders - (await spotsLeft()) + 1;
    await db.update(drivers).set({ foundingNumber: next }).where(eq(drivers.id, d.id));
    expect(await joinProgram(d.id)).toBe(next);
    const [after] = await db.select().from(drivers).where(eq(drivers.id, d.id));
    expect(after.foundingNumber).toBe(next);
    expect(after.inviteCode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(await joinProgram(d.id)).toBe(next);
    expect((await db.select().from(drivers).where(eq(drivers.id, d.id)))[0].inviteCode).toBe(after.inviteCode);
  });

  it("stores a badge number the first time it is shown, so two drivers can never show the same one", async () => {
    const a = await newDriver({ verifiedAt: new Date(Date.now() - 2 * DAY) });
    const b = await newDriver({ verifiedAt: new Date(Date.now() - DAY) });
    // b's badge is shown first. a was verified earlier but has no stored number yet.
    const nb = await foundingNumber(b);
    const na = await foundingNumber(a);
    expect(nb).toBeGreaterThan(0);
    expect(na).toBeGreaterThan(0);
    expect(na).not.toBe(nb);
    const stored = Object.fromEntries((await db.select().from(drivers).where(sql`${drivers.id} in (${a.id}, ${b.id})`)).map((d) => [d.id, d.foundingNumber]));
    expect(stored).toEqual({ [a.id]: na, [b.id]: nb });
    expect(await foundingNumber({ ...a, foundingNumber: na })).toBe(na);
    expect(await foundingNumber({ ...a, isDemo: true })).toBeNull();
    expect(await foundingNumber({ ...a, status: "flagged" })).toBeNull();
    expect(await foundingNumber(null)).toBeNull();
  });

  it("numbers founding drivers one after another, never twice, even when they arrive together", async () => {
    const batch = await Promise.all(Array.from({ length: 8 }, () => newDriver()));
    const numbers = await Promise.all(batch.map((d) => joinProgram(d.id)));
    expect(new Set(numbers).size).toBe(8);
    expect(numbers.every((n) => typeof n === "number")).toBe(true);
    expect(await joinProgram(batch[0].id)).toBe(numbers[0]); // asking again changes nothing
    const flagged = await newDriver({ status: "flagged", verifiedAt: null });
    expect(await joinProgram(flagged.id)).toBeNull();
    const demo = await newDriver({ isDemo: true });
    expect(await joinProgram(demo.id)).toBeNull();
  });

  it("pays 2 stars once per statement and once per calendar week", async () => {
    const d = await newDriver();
    const first = await newStatement(d.id, 0);
    await awardForStatement(first.id);
    await awardForStatement(first.id);
    expect(await balanceOf(d.id)).toBe(2);
    const sameWeek = await newStatement(d.id, 0);
    await awardForStatement(sameWeek.id);
    expect(await balanceOf(d.id)).toBe(2);
    expect(await statementStars(sameWeek.id)).toEqual({ earned: 0, why: "week_done" });
    const lastWeek = await newStatement(d.id, 1);
    await awardForStatement(lastWeek.id);
    expect(await balanceOf(d.id)).toBe(4);
  });

  it("pays for the last 4 pay weeks only, and never for a statement that is not verified", async () => {
    const d = await newDriver();
    const old = await newStatement(d.id, 0, { payPeriodEnd: dayString(40) });
    await awardForStatement(old.id);
    expect(await statementStars(old.id)).toEqual({ earned: 0, why: "too_old" });
    const held = await newStatement(d.id, 1, { status: "flagged" });
    await awardForStatement(held.id);
    expect(await statementStars(held.id)).toEqual({ earned: 0, why: "waiting" });
    expect(await balanceOf(d.id)).toBe(0);
    // Four recent weeks on day one: 8 stars. (Week 1 was still free: the held statement never earned.)
    for (const w of [0, 1, 2, 3]) await awardForStatement((await newStatement(d.id, w)).id);
    expect(await balanceOf(d.id)).toBe(8);
    // The held one is approved later, but its week has been paid for: nothing more.
    await db.update(statements).set({ status: "verified" }).where(eq(statements.id, held.id));
    await awardForStatement(held.id);
    expect(await balanceOf(d.id)).toBe(8);
    expect(await statementStars(held.id)).toEqual({ earned: 0, why: "week_done" });
  });

  it("takes the stars back when a statement is rejected, and frees the week for a corrected one", async () => {
    const d = await newDriver();
    const s = await newStatement(d.id, 2);
    await awardForStatement(s.id);
    await db.update(statements).set({ status: "rejected" }).where(eq(statements.id, s.id));
    await takeBackForStatement(s.id);
    await takeBackForStatement(s.id);
    expect(await balanceOf(d.id)).toBe(0);
    const fixed = await newStatement(d.id, 2);
    await awardForStatement(fixed.id);
    expect(await balanceOf(d.id)).toBe(2);
  });

  it("pays an invite once, when the invited driver's first statement is verified", async () => {
    const inviter = await newDriver();
    await joinProgram(inviter.id);
    const [{ inviteCode }] = await db.select().from(drivers).where(eq(drivers.id, inviter.id));
    expect(await inviterFor(inviteCode!.toLowerCase())).toBe(inviter.id);
    expect(await inviterFor("ZZZZZZ")).toBeNull();
    expect(await inviterFor("")).toBeNull();

    const friend = await newDriver({ invitedBy: inviter.id });
    const idle = await newDriver({ invitedBy: inviter.id }); // signs up, never uploads
    expect((await memberView(inviter)).invites).toEqual({ joined: 2, counted: 0 });
    const s = await newStatement(friend.id, 0);
    await awardForStatement(s.id);
    await awardForStatement((await newStatement(friend.id, 1)).id);
    expect(await balanceOf(inviter.id)).toBe(STARS.perInvite);
    expect((await memberView(inviter)).invites).toEqual({ joined: 2, counted: 1 });
    expect(idle.invitedBy).toBe(inviter.id);

    // An old statement earns the friend nothing, but it still shows the friend is a real, active driver.
    const other = await newDriver({ invitedBy: inviter.id });
    await awardForStatement((await newStatement(other.id, 0, { payPeriodEnd: dayString(60) })).id);
    expect(await balanceOf(other.id)).toBe(0);
    expect(await balanceOf(inviter.id)).toBe(2 * STARS.perInvite);
  });

  it("does not pay an invite to someone outside the first 1,000, and takes it back if the statement falls", async () => {
    const outsider = await newDriver({ status: "flagged", verifiedAt: null }); // never became a founding driver
    const friend = await newDriver({ invitedBy: outsider.id });
    await awardForStatement((await newStatement(friend.id)).id);
    expect(await balanceOf(outsider.id)).toBe(0);

    const inviter = await newDriver();
    await joinProgram(inviter.id);
    const guest = await newDriver({ invitedBy: inviter.id });
    const only = await newStatement(guest.id);
    await awardForStatement(only.id);
    expect(await balanceOf(inviter.id)).toBe(1);
    await db.update(statements).set({ status: "rejected" }).where(eq(statements.id, only.id));
    await takeBackForStatement(only.id);
    expect(await balanceOf(inviter.id)).toBe(0);
  });

  it("stops handing out numbers at 1,000", async () => {
    const last = await newDriver();
    await joinProgram(last.id);
    const [{ foundingNumber: real }] = await db.select().from(drivers).where(eq(drivers.id, last.id));
    await db.update(drivers).set({ foundingNumber: STARS.founders }).where(eq(drivers.id, last.id));
    expect(await spotsLeft()).toBe(0);
    const late = await newDriver();
    expect(await joinProgram(late.id)).toBeNull();
    const s = await newStatement(late.id);
    await awardForStatement(s.id);
    expect(await balanceOf(late.id)).toBe(0);
    await db.update(drivers).set({ foundingNumber: real }).where(eq(drivers.id, last.id));
  });

  it("opens the store only with the program on and something to sell", async () => {
    expect((await storeProducts()).length).toBe(12);
    expect((await storeProducts())[0].stars).toBe(10);
    expect((await storeProducts()).every((p) => p.photo === `${p.slug}.svg`)).toBe(true); // every item has its picture
    await db.update(products).set({ active: false });
    expect(await switchStore(true)).toBe(false);
    await db.update(products).set({ active: true });
    // Not while the program is off either, and a refused try must not leave the store set to open later by itself.
    await switchProgram(false);
    expect(await switchStore(true)).toBe(false);
    await switchProgram(true);
    expect(await starSwitches()).toEqual({ program: true, store: false });
    expect(await switchStore(true)).toBe(true);
    expect(await starSwitches()).toEqual({ program: true, store: true });
  });

  it("closes the store when the program is turned off, and leaves it closed when the program comes back", async () => {
    await switchProgram(false);
    expect(await starSwitches()).toEqual({ program: false, store: false });
    await switchProgram(true);
    expect(await starSwitches()).toEqual({ program: true, store: false });
    expect(await switchStore(true)).toBe(true);
  });

  it("spends stars once: the order, the stock and the balance move together", async () => {
    const d = await newDriver();
    await joinProgram(d.id);
    await db.update(products).set({ stock: 1 }).where(eq(products.slug, "fair-haul-hat"));
    expect(await placeOrder(d.id, "fair-haul-hat", null, address)).toEqual({ ok: false, why: "short" });
    await give(d.id, 20);
    // Two taps at once, stars for one hat, one hat on the shelf.
    const results = await Promise.all([placeOrder(d.id, "fair-haul-hat", null, address), placeOrder(d.id, "fair-haul-hat", null, address)]);
    expect(results.filter((r) => r.ok).length).toBe(1);
    expect(await balanceOf(d.id)).toBe(5);
    const [hat] = await db.select().from(products).where(eq(products.slug, "fair-haul-hat"));
    expect(hat.stock).toBe(0);
    await give(d.id, 50);
    expect(await placeOrder(d.id, "fair-haul-hat", null, address)).toEqual({ ok: false, why: "sold_out" });
    expect(await placeOrder(d.id, "work-gloves", null, address)).toEqual({ ok: false, why: "size" });
    expect(await placeOrder(d.id, "work-gloves", "L", address)).toMatchObject({ ok: true });
    expect(await placeOrder(d.id, "no-such-item", null, address)).toEqual({ ok: false, why: "gone" });
    const mine = await db.select().from(orders).where(eq(orders.driverId, d.id));
    expect(mine.map((o) => [o.productName, o.size, o.stars, o.status, o.shipCity]).sort()).toEqual([
      ["FAIR HAUL trucker hat", null, 15, "placed", "Joliet"],
      ["Leather-palm work gloves", "L", 10, "placed", "Joliet"],
    ]);
  });

  it("refuses an order from a driver outside the program or while the store is closed", async () => {
    const outsider = await newDriver({ status: "flagged", verifiedAt: null });
    await give(outsider.id, 50);
    expect(await placeOrder(outsider.id, "tire-thumper", null, address)).toEqual({ ok: false, why: "not_member" });
    const d = await newDriver();
    await joinProgram(d.id);
    await give(d.id, 50);
    await switchStore(false);
    expect(await placeOrder(d.id, "tire-thumper", null, address)).toEqual({ ok: false, why: "closed" });
    await switchStore(true);
    expect(await placeOrder(d.id, "tire-thumper", null, address)).toMatchObject({ ok: true });
  });

  it("gives the stars and the item back when an unshipped order is cancelled, once", async () => {
    const d = await newDriver();
    await joinProgram(d.id);
    await give(d.id, 15);
    await db.update(products).set({ stock: 3 }).where(eq(products.slug, "hi-vis-vest"));
    await placeOrder(d.id, "hi-vis-vest", "XL", address);
    const [order] = await db.select().from(orders).where(eq(orders.driverId, d.id));
    expect(await balanceOf(d.id)).toBe(0);
    await cancelOrder(order.id);
    await cancelOrder(order.id);
    expect(await balanceOf(d.id)).toBe(15);
    expect((await db.select().from(products).where(eq(products.slug, "hi-vis-vest")))[0].stock).toBe(3);
    // A shipped order is done: it cannot be cancelled for stars.
    await placeOrder(d.id, "hi-vis-vest", "XL", address);
    const [second] = await db.select().from(orders).where(sql`${orders.driverId} = ${d.id} and ${orders.status} = 'placed'`);
    await shipOrder(second.id, "9400 1000 0000 0000 0000 00");
    await cancelOrder(second.id);
    expect(await balanceOf(d.id)).toBe(0);
    expect((await db.select().from(orders).where(eq(orders.id, second.id)))[0]).toMatchObject({ status: "shipped", tracking: "9400 1000 0000 0000 0000 00" });
  });

  it("erases a shipping address 60 days after the order is closed, and not before", async () => {
    const d = await newDriver();
    await joinProgram(d.id);
    await give(d.id, 30);
    await placeOrder(d.id, "tire-thumper", null, address);
    await placeOrder(d.id, "tire-gauge", null, address);
    await placeOrder(d.id, "pin-puller", null, address);
    const [old, recent, open] = await db.select().from(orders).where(eq(orders.driverId, d.id)).orderBy(orders.number);
    await shipOrder(old.id, null);
    await shipOrder(recent.id, null);
    await db.update(orders).set({ closedAt: new Date(Date.now() - 61 * DAY) }).where(eq(orders.id, old.id));
    await db.update(orders).set({ closedAt: new Date(Date.now() - 59 * DAY) }).where(eq(orders.id, recent.id));
    await eraseOldAddresses();
    const after = Object.fromEntries((await db.select().from(orders).where(eq(orders.driverId, d.id))).map((o) => [o.id, o]));
    expect(after[old.id]).toMatchObject({ shipName: null, shipLine1: null, shipCity: null, shipState: null, shipZip: null, productName: "Tire thumper" });
    expect(after[old.id].addressErasedAt).toBeInstanceOf(Date);
    expect(after[recent.id].shipLine1).toBe("1 Main St");
    expect(after[open.id].shipLine1).toBe("1 Main St");
  });

  it("adds up what the owner owes", async () => {
    const t = await starTotals();
    const [{ owed }] = await db.select({ owed: sql<number>`coalesce(sum(${starEvents.stars}), 0)`.mapWith(Number) }).from(starEvents);
    expect(t.owed).toBe(owed);
    expect(t.members).toBeGreaterThan(10);
    expect(t.spotsLeft).toBe(await spotsLeft()); // numbers are never reused, so this is 1,000 minus the highest one given
    expect(t.openOrders).toBeGreaterThan(0);
    expect(t.spent).toBeGreaterThan(0);
  });
});
