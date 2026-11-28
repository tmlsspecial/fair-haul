import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { StepShell } from "@/components/site";
import { getSession } from "@/lib/session";
import { RateForm } from "../../forms";

export const metadata = { title: "Five quick taps" };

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
        <h1 className="step-title">How&apos;s {short} treating you?</h1>
        <p className="text-[15px] text-muted">Five quick taps. No typing. Your answers are anonymous.</p>
      </div>
      <RateForm id={id} />
      <Link href={`/upload/${id}/result`} className="flex min-h-11 items-center justify-center text-[15px] text-muted underline underline-offset-4">
        Skip for now
      </Link>
    </StepShell>
  );
}
