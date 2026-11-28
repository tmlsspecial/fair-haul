import { redirect } from "next/navigation";
import { StepShell, Progress, Note } from "@/components/site";
import { getSession } from "@/lib/session";
import { getDriver } from "@/lib/data";
import { PhoneForm } from "./forms";

export const metadata = { title: "Sign up or log in" };

export default async function SignupPage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (driver) redirect(driver.status === "pending_cdl" ? "/signup/cdl" : "/upload");

  return (
    <StepShell step="Verify · 1 of 3">
      <Progress total={3} done={1} />
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">See what drivers really take home</h1>
        <p className="text-[15px] leading-normal text-muted">Sign up or log in with your phone. One account per driver keeps the rankings honest.</p>
      </div>
      <PhoneForm />
      <Note>Your number is only used to sign in. We never share it, and your carrier never sees it.</Note>
    </StepShell>
  );
}
