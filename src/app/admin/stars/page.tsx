import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { STARS } from "@/lib/stars";
import { GearArt } from "@/components/stars";
import { ensureCatalog, eraseOldAddresses, starSwitches, starTotals } from "@/lib/star-program";
import { adminLogout } from "../actions";
import { addProduct, cancelStoreOrder, markShipped, saveProduct, setProgram, setStore } from "./actions";

export const metadata = { title: "Stars" };
export const dynamic = "force-dynamic";

const NOTES: Record<string, [string, boolean]> = {
  saved: ["Saved.", true],
  added: ["Added. Give it a star price and tick it when it is ready for drivers.", true],
  shipped: ["Marked as shipped. The driver sees it on their Stars page.", true],
  cancelled: ["Cancelled. The stars are back with the driver.", true],
  price: [`A star price is a whole number, ${STARS.minPrice} or more. Nothing was changed.`, false],
  stock: ["Stock is a whole number, or empty if you don't count it. Nothing was changed.", false],
  name: ["An item needs a name and a line about it. Nothing was changed.", false],
  "no-items": ["The store can't open yet: turn the program on and have at least one item ticked with a star price.", false],
};

const when = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card flex flex-col gap-0.5 p-4">
      <div className="text-[13.5px] text-muted">{label}</div>
      <div className="num text-[28px] font-bold text-fg">{value}</div>
      {hint ? <div className="text-[13px] text-muted">{hint}</div> : null}
    </div>
  );
}

export default async function AdminStarsPage({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const session = await getSession();
  if (!session.admin) redirect("/admin/login");
  await ensureCatalog();
  await eraseOldAddresses();

  const [switches, totals, items, open, closed, { note }] = await Promise.all([
    starSwitches(),
    starTotals(),
    db.select().from(schema.products).orderBy(sql`${schema.products.stars} asc nulls last`, asc(schema.products.sort)), // cheapest first, as drivers see them
    db
      .select({ o: schema.orders, founding: schema.drivers.foundingNumber, photo: schema.products.photo, kind: schema.products.kind })
      .from(schema.orders)
      .innerJoin(schema.drivers, eq(schema.drivers.id, schema.orders.driverId))
      .leftJoin(schema.products, eq(schema.products.id, schema.orders.productId))
      .where(eq(schema.orders.status, "placed"))
      .orderBy(asc(schema.orders.placedAt)),
    db.select().from(schema.orders).where(ne(schema.orders.status, "placed")).orderBy(desc(schema.orders.closedAt)).limit(15),
    searchParams,
  ]);
  const shown = items.filter((p) => p.active && p.stars !== null && p.stars >= STARS.minPrice).length;
  const message = note ? NOTES[note] : null;
  const n = (v: number) => v.toLocaleString("en-US");

  return (
    <main className="mx-auto flex max-w-[980px] flex-col gap-10 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">Stars</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin" className="btn-secondary !min-h-11 !text-sm">
            Review queue
          </Link>
          <Link href="/admin/numbers" className="btn-secondary !min-h-11 !text-sm">
            Numbers
          </Link>
          <form action={adminLogout}>
            <button className="btn-secondary !min-h-11 !text-sm">Log out</button>
          </form>
        </div>
      </div>

      {message ? (
        <div role="status" className={`rounded-2xl border px-4 py-3 text-[15px] ${message[1] ? "border-good/40 bg-card text-fg" : "border-bad/40 bg-card text-bad"}`}>
          {message[0]}
        </div>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Switches</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="card flex flex-col gap-3 p-5">
            <div className="text-[17px] font-semibold text-fg">The star program is {switches.program ? "on" : "off"}</div>
            <p className="text-[14.5px] leading-normal text-muted">
              {switches.program
                ? `Founding drivers earn ${STARS.perStatement} stars for each verified statement from the last 4 pay weeks and ${STARS.perInvite} for each driver they bring in. They see the Stars page and the items you have ticked. Turning it off hides all of that and closes the store; stars already earned are kept.`
                : "Drivers see nothing about stars and nothing is earned. Turning it on lets in every driver already verified and pays for their statements from the last 4 pay weeks."}
            </p>
            <form action={setProgram}>
              <input type="hidden" name="to" value={switches.program ? "off" : "on"} />
              <button className={switches.program ? "btn-secondary !min-h-11 !text-sm" : "btn-primary !min-h-11 !text-sm"}>
                {switches.program ? "Turn the program off" : "Turn the program on"}
              </button>
            </form>
          </div>
          <div className="card flex flex-col gap-3 p-5">
            <div className="text-[17px] font-semibold text-fg">The store is {switches.store ? "open" : "closed"}</div>
            <p className="text-[14.5px] leading-normal text-muted">
              {switches.store
                ? "Drivers can use their stars. Each order shows below with the address to ship to."
                : "Drivers can see the gear and their stars, but can't order yet. Open it when you have the items on hand."}{" "}
              {shown} of {items.length} items are showing to drivers.
            </p>
            <form action={setStore}>
              <input type="hidden" name="to" value={switches.store ? "off" : "on"} />
              <button className={switches.store ? "btn-secondary !min-h-11 !text-sm" : "btn-primary !min-h-11 !text-sm"}>{switches.store ? "Close the store" : "Open the store"}</button>
            </form>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Where it stands</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Tile label="Founding drivers" value={n(totals.members)} hint={`${n(totals.spotsLeft)} spots left`} />
          <Tile label="Stars earned" value={n(totals.given)} />
          <Tile label="Stars used" value={n(totals.spent)} />
          <Tile label="Stars owed" value={n(totals.owed)} hint="Gear you may still send" />
          <Tile label="Orders to ship" value={n(totals.openOrders)} />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-display text-xl font-bold">Orders to ship</h2>
        {open.length === 0 ? <p className="text-[15px] text-muted">No orders waiting.</p> : null}
        <ul className="flex flex-col gap-3">
          {open.map(({ o, founding, photo, kind }) => (
            <li key={o.id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-start">
              <GearArt product={{ kind: kind ?? "tools", photo }} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="text-[17px] font-semibold text-fg [overflow-wrap:anywhere]">
                  #{o.number} · {o.productName}
                  {o.size ? ` · size ${o.size}` : ""}
                </div>
                <div className="text-[13.5px] text-muted">
                  {o.stars} stars · ordered {when(o.placedAt)} · founding driver #{founding ?? "?"}
                </div>
                <address className="mt-1 text-[15px] not-italic leading-snug text-fg [overflow-wrap:anywhere]">
                  {o.shipName}
                  <br />
                  {o.shipLine1}
                  {o.shipLine2 ? (
                    <>
                      <br />
                      {o.shipLine2}
                    </>
                  ) : null}
                  <br />
                  {o.shipCity}, {o.shipState} {o.shipZip}
                </address>
              </div>
              <div className="flex flex-none flex-col gap-2.5">
                <form action={markShipped} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={o.id} />
                  <label htmlFor={`tracking-${o.id}`} className="sr-only">
                    Tracking number for order {o.number}
                  </label>
                  <input id={`tracking-${o.id}`} name="tracking" placeholder="Tracking number (optional)" className="field !min-h-11 w-[230px] !text-sm" maxLength={60} />
                  <button className="btn-primary !min-h-11 !px-4 !text-sm">Mark shipped</button>
                </form>
                <form action={cancelStoreOrder}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="btn-secondary !min-h-11 !px-4 !text-sm">Cancel and give the stars back</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
        {closed.length ? (
          <details className="text-[15px]">
            <summary className="tap inline-block cursor-pointer text-muted">Shipped and cancelled orders ({closed.length} most recent)</summary>
            <ul className="mt-3 flex flex-col gap-1.5 text-[14.5px] text-soft">
              {closed.map((o) => (
                <li key={o.id} className="[overflow-wrap:anywhere]">
                  #{o.number} · {o.productName}
                  {o.size ? ` (${o.size})` : ""} · {o.status === "shipped" ? "shipped" : "cancelled"} {o.closedAt ? when(o.closedAt) : ""}
                  {o.tracking ? ` · ${o.tracking}` : ""}
                  {o.addressErasedAt ? " · address erased" : o.shipCity ? ` · ${o.shipName}, ${o.shipCity} ${o.shipState}` : ""}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <p className="text-[13.5px] leading-normal text-muted">A shipping address is erased {STARS.addressKeepDays} days after its order is shipped or cancelled. Drivers are told this at checkout.</p>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold">The gear</h2>
          <p className="text-[14.5px] leading-normal text-muted">
            Drivers see an item when it is ticked and has a star price of {STARS.minPrice} or more. Leave stock empty if you don&apos;t count it; at 0 the item shows as out. Sizes are a list with commas, or empty for
            one size. The pictures are drawings of each kind of item; photos of the real items can replace them.
          </p>
        </div>
        <ul className="flex flex-col gap-3">
          {items.map((p) => (
            <li key={p.id} className="card p-4">
              <form action={saveProduct} className="grid grid-cols-2 items-end gap-3 md:grid-cols-12">
                <input type="hidden" name="id" value={p.id} />
                <div className="col-span-2 flex items-end gap-3 md:col-span-5">
                  <GearArt product={p} size="sm" />
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-muted">
                    Item
                    <input name="name" defaultValue={p.name} className="field !min-h-11 !text-sm" maxLength={80} required />
                  </label>
                </div>
                <label className="col-span-2 flex flex-col gap-1 text-[13px] text-muted md:col-span-7">
                  One line about it
                  <input name="blurb" defaultValue={p.blurb} className="field !min-h-11 !text-sm" maxLength={140} required />
                </label>
                <label className="flex flex-col gap-1 text-[13px] text-muted md:col-span-2">
                  Stars
                  <input name="stars" defaultValue={p.stars ?? ""} inputMode="numeric" className="field !min-h-11 !text-sm" maxLength={4} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] text-muted md:col-span-2">
                  Stock
                  <input name="stock" defaultValue={p.stock ?? ""} inputMode="numeric" className="field !min-h-11 !text-sm" maxLength={5} />
                </label>
                <label className="col-span-2 flex flex-col gap-1 text-[13px] text-muted md:col-span-4">
                  Sizes
                  <input name="sizes" defaultValue={p.sizes.join(", ")} className="field !min-h-11 !text-sm" maxLength={80} />
                </label>
                <label className="flex min-h-11 items-center gap-2 text-[14px] text-fg md:col-span-2 md:justify-center">
                  <input type="checkbox" name="active" defaultChecked={p.active} className="h-5 w-5 accent-[var(--accent)]" />
                  Show
                </label>
                <button className="btn-secondary !min-h-11 !px-4 !text-sm md:col-span-2">Save</button>
              </form>
            </li>
          ))}
        </ul>
        <details className="text-[15px]">
          <summary className="tap inline-block cursor-pointer text-muted">Add an item</summary>
          <form action={addProduct} className="mt-3 grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_160px_auto]">
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Item
              <input name="name" className="field !min-h-11 !text-sm" maxLength={80} required />
            </label>
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              One line about it
              <input name="blurb" className="field !min-h-11 !text-sm" maxLength={140} required />
            </label>
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Kind
              <select name="kind" className="field !min-h-11 !text-sm" defaultValue="tools">
                <option value="tools">Tools</option>
                <option value="cab">In the cab</option>
                <option value="load">Load and trailer</option>
                <option value="wear">Things to wear</option>
              </select>
            </label>
            <button className="btn-secondary !min-h-11 !px-4 !text-sm">Add</button>
          </form>
        </details>
      </section>
    </main>
  );
}
