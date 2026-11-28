import { redirect } from "next/navigation";
import { StepShell, Progress, Note } from "@/components/site";
import { getSession } from "@/lib/session";
import { getDriver } from "@/lib/data";
import { devMode, hasAi } from "@/lib/env";
import { CdlForm } from "../forms";

export const metadata = { title: "Verify your CDL" };

export default async function CdlPage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  if (driver.status !== "pending_cdl") redirect("/upload");

  return (
    <StepShell step="Verify · 2 of 3">
      <Progress total={3} done={2} />
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[38px] font-extrabold leading-[1] tracking-[-0.005em] text-brand">Snap the front of your CDL</h1>
        <p className="text-[15px] leading-normal text-muted">This proves you&apos;re a real driver, so carriers and recruiters can&apos;t post fake pay.</p>
      </div>
      <CdlForm devMode={devMode && !hasAi} />
      <Note>We check it, then delete the photo. We never keep your license number. Only your name, to match your settlements.</Note>
    </StepShell>
  );
}
