import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { StepShell } from "@/components/site";
import { getSession } from "@/lib/session";
import { RateForm } from "../../forms";

export const metadata = { title: "Three quick taps" };

export default async function RatePage({ params }: { params: Promise<{ id: string }> }) {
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
  if (row.st.status === "pending_confirm") redirect(`/upload/${id}/confirm`);

  const short = (row.carrier?.legalName ?? "your carrier").split(/\s+/)[0];

  return (
    <StepShell step="Step 2 of 2">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">How&apos;s {short} treating you?</h1>
        <p className="text-[15px] text-muted">Five quick taps. No typing. Your answers are anonymous.</p>
      </div>
      <RateForm id={id} />
      <Link href={`/upload/${id}/result`} className="text-center text-sm text-muted">
        Skip for now
      </Link>
    </StepShell>
  );
}
