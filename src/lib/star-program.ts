import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Driver, Product } from "@/db/schema";
import { STARS, STARTER_PRODUCTS, cleanInviteCode, makeInviteCode, orderBlock, statementEarns, type Address, type OrderBlock } from "./stars";

/**
 * The star program's database work: who is in, the ledger of stars, the store and its orders.
 * The rules themselves (what earns, what an item may cost, what an address must look like) are in stars.ts.
 */

const { drivers, statements, starEvents, products, orders, settings } = schema;
const total = sql<number>`coalesce(sum(${starEvents.stars}), 0)`.mapWith(Number);

// ---------------------------------------------------------------------------------------------------------------
// Switches. The program and the store are both off until the owner turns them on in the owner page.

export async function starSwitches(): Promise<{ program: boolean; store: boolean }> {
  const rows = await db.select().from(settings).where(inArray(settings.key, ["stars_program", "stars_store"]));
  const on = (key: string) => rows.some((r) => r.key === key && r.value === "on");
  return { program: on("stars_program"), store: on("stars_program") && on("stars_store") };
}

async function setSwitch(key: string, on: boolean) {
  const value = on ? "on" : "off";
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/**
 * Turning the program on lets in every driver already verified, oldest first, and pays for the statements they
 * already have from the last 4 pay weeks, counted from today. It does not reach further back than that, however
 * long a driver has been uploading: the owner page says so, and it keeps what he owes on day one small.
 */
export async function switchProgram(on: boolean) {
  await setSwitch("stars_program", on);
  // Turning the program off closes the store with it, so it does not open by itself when the program comes back.
  if (!on) return setSwitch("stars_store", false);
  const waiting = await db
    .select({ id: drivers.id })
    .from(drivers)
    .where(and(eq(drivers.status, "verified"), eq(drivers.isDemo, false), or(isNull(drivers.foundingNumber), isNull(drivers.inviteCode))))
    .orderBy(asc(drivers.verifiedAt), asc(drivers.createdAt));
  for (const d of waiting) await joinProgram(d.id);
  const since = new Date(Date.now() - STARS.recentDays * 86_400_000).toISOString().slice(0, 10);
  const recent = await db
    .select({ id: statements.id })
    .from(statements)
    .where(and(eq(statements.status, "verified"), eq(statements.isDemo, false), gte(statements.payPeriodEnd, since)))
    .orderBy(asc(statements.createdAt));
  for (const s of recent) await awardForStatement(s.id);
}

/** The store can open only while the program is on and at least one item is priced and ticked. */
export async function switchStore(open: boolean): Promise<boolean> {
  if (open && !((await starSwitches()).program && (await storeProducts()).length)) return false;
  await setSwitch("stars_store", open);
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// Members: the first 1,000 drivers whose CDL check passed.

/**
 * Give a verified driver the next founding number and an invite code, if a spot is left. Safe to call again.
 * The number is the same Founding Driver number the badge shows, and it is given whether or not the star switch is
 * on: being a founding driver came first, stars are what founding drivers earn.
 * A driver who already has a number keeps it (drivers verified before this program were numbered by a migration,
 * in the order they were verified) and only gets the invite code they are missing.
 */
export async function joinProgram(driverId: string): Promise<number | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(771100)`); // one driver at a time, so a number is never given twice
    const [d] = await tx.select().from(drivers).where(eq(drivers.id, driverId)).limit(1);
    if (!d || d.isDemo || d.status !== "verified") return null;
    if (d.foundingNumber && d.inviteCode) return d.foundingNumber;
    let number = d.foundingNumber;
    if (!number) {
      const [{ top }] = await tx.select({ top: sql<number>`coalesce(max(${drivers.foundingNumber}), 0)`.mapWith(Number) }).from(drivers);
      if (top >= STARS.founders) return null;
      number = top + 1;
    }
    let code = d.inviteCode;
    for (let tries = 0; !code && tries < 10; tries++) {
      const candidate = makeInviteCode(randomBytes(6));
      const [taken] = await tx.select({ id: drivers.id }).from(drivers).where(eq(drivers.inviteCode, candidate)).limit(1);
      if (!taken) code = candidate;
    }
    await tx.update(drivers).set({ foundingNumber: number, inviteCode: code }).where(eq(drivers.id, driverId));
    return number;
  });
}

/** Founding spots not given out yet. A number is never reused, so this is 1,000 minus the highest number given. */
export async function spotsLeft(): Promise<number> {
  const [{ top }] = await db.select({ top: sql<number>`coalesce(max(${drivers.foundingNumber}), 0)`.mapWith(Number) }).from(drivers);
  return Math.max(STARS.founders - top, 0);
}

/** The member whose invite code this is. Typed or from a link; null when it is nobody's. */
export async function inviterFor(rawCode: string | null | undefined): Promise<string | null> {
  const code = cleanInviteCode(rawCode);
  if (!code) return null;
  const [d] = await db.select({ id: drivers.id }).from(drivers).where(and(eq(drivers.inviteCode, code), isNotNull(drivers.foundingNumber))).limit(1);
  return d?.id ?? null;
}

// ---------------------------------------------------------------------------------------------------------------
// Earning.

/**
 * Called whenever a statement becomes verified. Pays the uploader (once per statement, once per calendar week,
 * recent pay weeks only) and, when this driver was invited, pays the inviter once.
 */
export async function awardForStatement(statementId: string): Promise<void> {
  if (!(await starSwitches()).program) return;
  const [row] = await db
    .select({ st: statements, driver: drivers })
    .from(statements)
    .innerJoin(drivers, eq(drivers.id, statements.driverId))
    .where(eq(statements.id, statementId))
    .limit(1);
  if (!row) return;
  const { st, driver } = row;
  const demo = st.isDemo || driver.isDemo;
  if (st.status === "verified" && !demo) await creditInviter(driver);

  const rule = statementEarns({ status: st.status, isDemo: demo, payPeriodEnd: st.payPeriodEnd, uploadedAt: st.createdAt });
  if (!rule.earns) return;
  if (!(driver.foundingNumber ?? (await joinProgram(driver.id)))) return;
  // The unique indexes turn a second award for the same statement or the same week into nothing.
  await db.insert(starEvents).values({ driverId: driver.id, kind: "statement", stars: STARS.perStatement, week: rule.week, statementId }).onConflictDoNothing();
}

/** An invite counts when the invited driver has a verified statement. The inviter must be a founding driver. */
async function creditInviter(invited: Driver) {
  if (!invited.invitedBy || invited.invitedBy === invited.id) return;
  const [inviter] = await db.select().from(drivers).where(eq(drivers.id, invited.invitedBy)).limit(1);
  if (!inviter?.foundingNumber || inviter.status !== "verified" || inviter.isDemo) return;
  await db.insert(starEvents).values({ driverId: inviter.id, kind: "invite", stars: STARS.perInvite, invitedDriverId: invited.id }).onConflictDoNothing();
}

/** Called when a statement is rejected after it earned. The stars come back out, and so does an invite that rested on it. */
export async function takeBackForStatement(statementId: string): Promise<void> {
  const [st] = await db.select().from(statements).where(eq(statements.id, statementId)).limit(1);
  const [award] = await db.select().from(starEvents).where(and(eq(starEvents.kind, "statement"), eq(starEvents.statementId, statementId))).limit(1);
  if (award) {
    const [done] = await db.insert(starEvents).values({ driverId: award.driverId, kind: "reversal", stars: -award.stars, statementId }).onConflictDoNothing().returning();
    // The week is free again, so a corrected statement for it can earn.
    if (done) await db.update(starEvents).set({ week: null }).where(eq(starEvents.id, award.id));
  }
  if (!st) return;
  const [stillHasOne] = await db.select({ id: statements.id }).from(statements).where(and(eq(statements.driverId, st.driverId), eq(statements.status, "verified"))).limit(1);
  if (stillHasOne) return;
  const [invite] = await db.select().from(starEvents).where(and(eq(starEvents.kind, "invite"), eq(starEvents.invitedDriverId, st.driverId))).limit(1);
  if (invite) await db.insert(starEvents).values({ driverId: invite.driverId, kind: "invite_back", stars: -invite.stars, invitedDriverId: st.driverId }).onConflictDoNothing();
}

export async function balanceOf(driverId: string): Promise<number> {
  const [r] = await db.select({ n: total }).from(starEvents).where(eq(starEvents.driverId, driverId));
  return r?.n ?? 0;
}

/** What one statement did for its uploader: earned, or the reason it did not. Shown on the result page. */
export async function statementStars(statementId: string): Promise<{ earned: number } | { earned: 0; why: "too_old" | "week_done" | "waiting" | "none" }> {
  const [award] = await db.select().from(starEvents).where(and(eq(starEvents.kind, "statement"), eq(starEvents.statementId, statementId))).limit(1);
  if (award) return { earned: award.stars };
  const [st] = await db.select().from(statements).where(eq(statements.id, statementId)).limit(1);
  if (!st) return { earned: 0, why: "none" };
  if (st.status === "flagged") return { earned: 0, why: "waiting" };
  const rule = statementEarns({ status: st.status, isDemo: st.isDemo, payPeriodEnd: st.payPeriodEnd, uploadedAt: st.createdAt });
  if (!rule.earns) return { earned: 0, why: rule.why === "too_old" ? "too_old" : "none" };
  return { earned: 0, why: "week_done" };
}

export type StarLine = { kind: string; stars: number; at: Date; what: string | null };

/** Everything the Stars page shows a member. Invites are counts only: the inviter never learns who joined. */
export async function memberView(driver: Driver) {
  const [balance, history, mine, [joined], [counted]] = await Promise.all([
    balanceOf(driver.id),
    db
      .select({ kind: starEvents.kind, stars: starEvents.stars, at: starEvents.createdAt, what: orders.productName })
      .from(starEvents)
      .leftJoin(orders, eq(orders.id, starEvents.orderId))
      .where(eq(starEvents.driverId, driver.id))
      .orderBy(desc(starEvents.createdAt))
      .limit(12),
    db.select().from(orders).where(eq(orders.driverId, driver.id)).orderBy(desc(orders.placedAt)).limit(20),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(drivers).where(eq(drivers.invitedBy, driver.id)),
    db.select({ n: total }).from(starEvents).where(and(eq(starEvents.driverId, driver.id), inArray(starEvents.kind, ["invite", "invite_back"]))),
  ]);
  return { balance, history: history as StarLine[], orders: mine, invites: { joined: joined?.n ?? 0, counted: Math.round((counted?.n ?? 0) / STARS.perInvite) } };
}

// ---------------------------------------------------------------------------------------------------------------
// The store.

/**
 * Put the owner's picks in an empty catalog, ticked and priced as he gave them. Runs when the stars page or the
 * owner page is first opened.
 */
export async function ensureCatalog() {
  const [any] = await db.select({ id: products.id }).from(products).limit(1);
  if (any) return;
  await db
    .insert(products)
    .values(STARTER_PRODUCTS.map((p, i) => ({ slug: p.slug, name: p.name, blurb: p.blurb, kind: p.kind, photo: p.photo, stars: p.stars, sizes: p.sizes ?? [], sort: i, active: true })))
    .onConflictDoNothing();
}

/** What drivers can see: items the owner has ticked and priced at the minimum or more. Cheapest first. */
export async function storeProducts(): Promise<(Product & { stars: number })[]> {
  const rows = await db.select().from(products).where(eq(products.active, true)).orderBy(asc(products.stars), asc(products.sort));
  return rows.filter((p): p is Product & { stars: number } => p.stars !== null && p.stars >= STARS.minPrice);
}

export type OrderResult = { ok: true; number: number } | { ok: false; why: OrderBlock | "gone" };

/** Spend stars on one item. Everything happens in one transaction, so stars and stock can never be spent twice. */
export async function placeOrder(driverId: string, slug: string, size: string | null, address: Address): Promise<OrderResult> {
  const { store } = await starSwitches();
  const result = await db.transaction(async (tx): Promise<OrderResult> => {
    const [driver] = await tx.select().from(drivers).where(eq(drivers.id, driverId)).for("update").limit(1);
    const [product] = await tx.select().from(products).where(eq(products.slug, slug)).for("update").limit(1);
    if (!driver || !product) return { ok: false, why: "gone" };
    const [{ n: balance }] = await tx.select({ n: total }).from(starEvents).where(eq(starEvents.driverId, driverId));
    const block = orderBlock({
      member: Boolean(driver.foundingNumber) && driver.status === "verified",
      storeOpen: store,
      active: product.active,
      price: product.stars,
      stock: product.stock,
      balance,
      sizes: product.sizes,
      size,
    });
    if (block || product.stars === null) return { ok: false, why: block ?? "unavailable" };
    if (product.stock !== null) await tx.update(products).set({ stock: product.stock - 1 }).where(eq(products.id, product.id));
    const [order] = await tx
      .insert(orders)
      .values({
        driverId,
        productId: product.id,
        productName: product.name,
        size: product.sizes.length ? size : null,
        stars: product.stars,
        shipName: address.name,
        shipLine1: address.line1,
        shipLine2: address.line2,
        shipCity: address.city,
        shipState: address.state,
        shipZip: address.zip,
      })
      .returning();
    await tx.insert(starEvents).values({ driverId, kind: "order", stars: -product.stars, orderId: order.id });
    return { ok: true, number: order.number };
  });
  await eraseOldAddresses();
  return result;
}

export async function shipOrder(orderId: string, tracking: string | null) {
  await db.update(orders).set({ status: "shipped", tracking, closedAt: new Date() }).where(and(eq(orders.id, orderId), eq(orders.status, "placed")));
}

/** Cancel an order that has not shipped: the stars go back to the driver and the item goes back on the shelf. */
export async function cancelOrder(orderId: string) {
  await db.transaction(async (tx) => {
    const [order] = await tx.update(orders).set({ status: "cancelled", closedAt: new Date() }).where(and(eq(orders.id, orderId), eq(orders.status, "placed"))).returning();
    if (!order) return;
    await tx.insert(starEvents).values({ driverId: order.driverId, kind: "refund", stars: order.stars, orderId }).onConflictDoNothing();
    if (order.productId) await tx.update(products).set({ stock: sql`${products.stock} + 1` }).where(and(eq(products.id, order.productId), isNotNull(products.stock)));
  });
}

/** A shipping address has no use once the package has had time to arrive. Erase it; the order line stays. */
export async function eraseOldAddresses() {
  const before = new Date(Date.now() - STARS.addressKeepDays * 86_400_000);
  await db
    .update(orders)
    .set({ shipName: null, shipLine1: null, shipLine2: null, shipCity: null, shipState: null, shipZip: null, addressErasedAt: new Date() })
    .where(and(inArray(orders.status, ["shipped", "cancelled"]), lt(orders.closedAt, before), isNull(orders.addressErasedAt)));
}

/** The owner's totals. "Owed" is what every driver's stars add up to today: gear he may still have to send. */
export async function starTotals() {
  const [[members], left, [given], [spent], [owed], [open]] = await Promise.all([
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(drivers).where(isNotNull(drivers.foundingNumber)),
    spotsLeft(),
    db.select({ n: total }).from(starEvents).where(inArray(starEvents.kind, ["statement", "invite", "reversal", "invite_back"])),
    db.select({ n: total }).from(starEvents).where(inArray(starEvents.kind, ["order", "refund"])),
    db.select({ n: total }).from(starEvents),
    db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(orders).where(eq(orders.status, "placed")),
  ]);
  return { members: members.n, spotsLeft: left, given: given.n, spent: Math.abs(spent.n), owed: owed.n, openOrders: open.n };
}
