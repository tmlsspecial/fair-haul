import { redirect } from "next/navigation";
import { StepShell, Progress, Note } from "@/components/site";
import { getSession } from "@/lib/session";
import { getDriver } from "@/lib/data";
import { RUN_BY_CARRIER } from "@/lib/legal";
import { PhoneForm } from "./forms";
import { starSwitches } from "@/lib/star-program";

export const metadata = { title: "Sign up or log in" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ unlock?: string }> }) {
  const { unlock } = await searchParams;
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (driver) redirect(driver.status === "pending_cdl" ? "/signup/cdl" : "/upload");

  return (
    <StepShell step="Verify · 1 of 3">
      <Progress total={3} done={1} />
      <div className="flex flex-col gap-1.5">
        <h1 className="step-title">Find out if you&apos;re paid fair</h1>
        <p className="text-[15px] leading-normal text-muted">Sign up or log in with your phone number. One account per driver keeps the numbers honest.</p>
      </div>
      {unlock === "carrier" ? (
        <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-[14px] leading-normal text-fg">
          <strong>Carrier pay is for verified drivers.</strong> Sign up with your phone and CDL to see what any carrier really pays. It takes about a minute.
        </div>
      ) : null}
      <PhoneForm askInvite={(await starSwitches()).program} />
      <Note>{RUN_BY_CARRIER ? "Your number is only used to sign in. We never share it with any carrier." : "Your number is only used to sign in. We never share it, and your carrier never sees it."}</Note>
    </StepShell>
  );
}
