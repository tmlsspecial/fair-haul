import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { StepShell, Note } from "@/components/site";
import { CheckIcon } from "@/components/icons";
import { getSession } from "@/lib/session";
import { EQUIPMENT, PAY_TYPES } from "@/lib/data";
import { formatUsd } from "@/lib/stats";
import { ConfirmForm } from "../../forms";
import { discardStatement } from "../../actions";

export const metadata = { title: "Is this right?" };

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default async function ConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session.driverId) redirect("/signup");

  const [row] = await db
    .select({ st: schema.statements, carrier: schema.carriers })
    .from(schema.statements)
    .leftJoin(schema.carriers, eq(schema.statements.carrierId, schema.carriers.id))
    .where(and(eq(schema.statements.id, id), eq(schema.statements.driverId, session.driverId)))
    .limit(1);
  if (!row) notFound();
  if (row.st.status !== "pending_confirm") redirect(`/upload/${id}/rate`);
  const { st, carrier } = row;

  const lines: [string, React.ReactNode][] = [
    [
      "Carrier",
      <div key="c" className="flex flex-col items-end gap-0.5">
        <div className="text-[15px] font-semibold">{carrier?.legalName ?? st.carrierNameOnStatement ?? "Not found"}</div>
        {carrier ? (
          <div className="flex items-center gap-1 text-xs text-good">
            <CheckIcon size={14} /> USDOT {carrier.dot} found
          </div>
        ) : (
          <div className="text-xs text-muted">Enter the USDOT number below</div>
        )}
      </div>,
    ],
    ["Pay week", `${fmtDate(st.payPeriodStart)} – ${fmtDate(st.payPeriodEnd)}`],
    ["Pay type", PAY_TYPES[st.payType ?? ""] ?? "Not shown"],
    ["Equipment", EQUIPMENT[st.equipment as keyof typeof EQUIPMENT] ?? st.equipment],
    ["Miles", st.miles?.toLocaleString("en-US") ?? "Not shown"],
  ];

  return (
    <StepShell step="Step 1 of 2">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">Is this right?</h1>
        <p className="text-[15px] leading-normal text-muted">We read this from your statement. Tap Yes, or fix anything we got wrong.</p>
      </div>
      <ConfirmForm
        id={st.id}
        needsDot={!carrier}
        dotOnStatement={(st.extracted as { dotOnStatement?: string | null } | null)?.dotOnStatement ?? null}
        carrierLabel={carrier?.legalName ?? null}
        payPeriodEnd={st.payPeriodEnd}
        payType={st.payType}
        miles={st.miles}
        netDollars={st.netCents == null ? null : st.netCents / 100}
        payTypes={PAY_TYPES}
        equipment={st.equipment}
        equipmentOptions={EQUIPMENT}
      >
        <div className="card flex flex-col px-[18px] py-1.5">
          {lines.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-3.5">
              <div className="text-sm text-muted">{k}</div>
              <div className="text-right text-[15px] font-semibold">{v}</div>
            </div>
          ))}
          <div className="flex items-center justify-between py-3.5">
            <div className="text-sm text-muted">Take-home this week</div>
            <div className="font-display text-2xl font-bold">{st.netCents == null ? "Not shown" : formatUsd(st.netCents / 100)}</div>
          </div>
        </div>
      </ConfirmForm>
      <Note>Your name and statement are never shown to anyone. Carriers only see anonymous totals once enough drivers report.</Note>
      <form action={discardStatement}>
        <input type="hidden" name="id" value={st.id} />
        <button className="w-full text-sm text-muted underline">Wrong file? Start over</button>
      </form>
    </StepShell>
  );
}
