import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { FLAG_LABELS, CDL_FLAG_LABELS } from "@/lib/checks";
import { PAY_TYPES } from "@/lib/data";
import { formatUsd } from "@/lib/stats";
import { reviewDriver, reviewStatement, adminLogout } from "./actions";

export const metadata = { title: "Review queue" };
export const dynamic = "force-dynamic";

const LABELS: Record<string, string> = {
  ...FLAG_LABELS,
  ...CDL_FLAG_LABELS,
  driver_in_review: "Driver's CDL is still in review",
  burst_hold: "Burst of uploads for this carrier from new accounts",
  possible_second_account: "Same name and CDL state as another account",
};

function Reasons({ list }: { list: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((r) => (
        <li key={r} className="rounded-full bg-action-soft px-2.5 py-1 text-xs font-semibold text-action">
          {LABELS[r] ?? r}
        </li>
      ))}
    </ul>
  );
}

/**
 * Approve and Reject. Each button carries its own decision to the server (see actions.ts for why), and no field
 * here is named "id" or "action": those names stand in for the form's own id and address in the browser.
 * The hidden, switched-off first button makes Enter in the note box do nothing, so a decision is always a click.
 */
function Buttons({ action, id }: { action: (decision: string, f: FormData) => Promise<void>; id: string }) {
  return (
    <form className="flex flex-wrap items-center gap-2">
      <button type="submit" disabled hidden tabIndex={-1} aria-hidden="true" />
      <input type="hidden" name="rowId" value={id} />
      <label htmlFor={`note-${id}`} className="sr-only">
        Note
      </label>
      <input id={`note-${id}`} name="note" placeholder="Note (optional)" className="field !min-h-11 max-w-[260px] !text-sm" />
      <button formAction={action.bind(null, "approve")} className="btn-primary !min-h-11 !px-4 !text-sm">
        Approve
      </button>
      <button formAction={action.bind(null, "reject")} className="btn-secondary !min-h-11 !px-4 !text-sm">
        Reject
      </button>
    </form>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ note?: string }> }) {
  const session = await getSession();
  if (!session.admin) redirect("/admin/login");
  const { note } = await searchParams;

  const [drivers, statements, [counts]] = await Promise.all([
    db.select().from(schema.drivers).where(eq(schema.drivers.status, "flagged")).orderBy(desc(schema.drivers.createdAt)).limit(100),
    db
      .select({ st: schema.statements, carrier: schema.carriers, driver: schema.drivers })
      .from(schema.statements)
      .innerJoin(schema.drivers, eq(schema.statements.driverId, schema.drivers.id))
      .leftJoin(schema.carriers, eq(schema.statements.carrierId, schema.carriers.id))
      .where(eq(schema.statements.status, "flagged"))
      .orderBy(desc(schema.statements.createdAt))
      .limit(200),
    db
      .select({
        verifiedDrivers: sql<number>`(select count(*)::int from drivers where status = 'verified' and not is_demo)`,
        verifiedStatements: sql<number>`(select count(*)::int from statements where status = 'verified' and not is_demo)`,
        carriers: sql<number>`(select count(distinct carrier_id)::int from statements where status = 'verified' and not is_demo)`,
      })
      .from(sql`(select 1) as one`),
  ]);

  return (
    <main className="mx-auto flex max-w-[1100px] flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">Review queue</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/numbers" className="btn-secondary !min-h-11 !text-sm">
            Numbers
          </Link>
          <Link href="/admin/stars" className="btn-secondary !min-h-11 !text-sm">
            Stars
          </Link>
          <form action={adminLogout}>
            <button className="btn-secondary !min-h-11 !text-sm">Log out</button>
          </form>
        </div>
      </div>

      {note === "nothing" ? (
        <div role="status" className="rounded-2xl border border-bad/40 bg-card px-4 py-3 text-[15px] text-bad">
          That click did not reach the server, so nothing was changed. Try the button again.
        </div>
      ) : null}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        {[
          ["Verified drivers", counts.verifiedDrivers],
          ["Verified statements", counts.verifiedStatements],
          ["Carriers with data", counts.carriers],
          ["Waiting for review", drivers.length + statements.length],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <div className="text-[13px] text-muted">{k}</div>
            <div className="font-display text-3xl font-bold">{v}</div>
          </div>
        ))}
      </div>
      <p className="-mt-4 text-xs text-muted">Counts leave out demo data.</p>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Drivers ({drivers.length})</h2>
        {drivers.length === 0 ? <p className="text-sm text-muted">Nothing to review.</p> : null}
        {drivers.map((d) => (
          <div key={d.id} className="card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div className="font-semibold">{d.legalName ?? "(no name read)"}</div>
              <div className="text-sm text-muted">
                CDL class {d.cdlClass ?? "?"} · {d.cdlState ?? "?"} · expires {d.cdlExpires ?? "?"} · signed up {d.createdAt.toLocaleDateString()}
              </div>
            </div>
            <Reasons list={d.flagReasons} />
            <Buttons action={reviewDriver} id={d.id} />
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Statements ({statements.length})</h2>
        {statements.length === 0 ? <p className="text-sm text-muted">Nothing to review.</p> : null}
        {statements.map(({ st, carrier, driver }) => (
          <div key={st.id} className="card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div className="font-semibold">
                {carrier?.legalName ?? st.carrierNameOnStatement ?? "Unknown carrier"}
                {carrier ? <span className="font-normal text-muted"> · USDOT {carrier.dot}</span> : null}
              </div>
              <div className="text-sm text-muted">Week ending {st.payPeriodEnd ?? "?"}</div>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-2 text-sm">
              <div>
                <span className="text-muted">CDL name:</span> {driver.legalName}
              </div>
              <div>
                <span className="text-muted">Name on statement:</span> {st.nameOnStatement ?? "—"}
              </div>
              <div>
                <span className="text-muted">Pay type:</span> {PAY_TYPES[st.payType ?? ""] ?? "—"}
              </div>
              <div>
                <span className="text-muted">Miles:</span> {st.miles?.toLocaleString() ?? "—"}
              </div>
              <div>
                <span className="text-muted">Gross:</span> {st.grossCents == null ? "—" : formatUsd(st.grossCents / 100)}
              </div>
              <div>
                <span className="text-muted">Deductions:</span> {st.deductionsCents == null ? "—" : formatUsd(st.deductionsCents / 100)}
              </div>
              <div>
                <span className="text-muted">Net:</span> <strong>{st.netCents == null ? "—" : formatUsd(st.netCents / 100)}</strong>
              </div>
              <div>
                <span className="text-muted">Driver edited:</span> {st.driverEdited ? "Yes" : "No"}
              </div>
            </div>
            <Reasons list={st.flagReasons} />
            <Buttons action={reviewStatement} id={st.id} />
          </div>
        ))}
      </section>
      <p className="text-xs text-muted">
        The original files aren&apos;t stored, so review uses the numbers we read. If something looks off, reject it. The driver can upload again.
      </p>
    </main>
  );
}
