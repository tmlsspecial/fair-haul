import Link from "next/link";
import { redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { getSession } from "@/lib/session";
import { getDriver, getDriverStatements } from "@/lib/data";
import { UploadForm } from "./forms";

export const metadata = { title: "Upload your settlement" };

export default async function UploadPage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  if (driver.status === "pending_cdl") redirect("/signup/cdl");
  const count = (await getDriverStatements(driver.id)).filter((s) => s.st.status !== "pending_confirm").length;

  return (
    <StepShell step={count ? `${count} uploaded` : undefined}>
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">Snap this week&apos;s settlement</h1>
        <p className="text-[15px] leading-normal text-muted">Line up the whole page. We read it for you.</p>
      </div>
      <UploadForm />
      <nav aria-label="Driver" className="grid grid-cols-2 gap-2 text-center text-sm font-semibold">
        <Link href="/me" className="btn-secondary">
          My pay
        </Link>
        <Link href="/rankings" className="btn-secondary">
          Rankings
        </Link>
      </nav>
    </StepShell>
  );
}
