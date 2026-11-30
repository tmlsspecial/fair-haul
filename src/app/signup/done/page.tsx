import { SuccessCheck } from "@/components/gsap";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { CheckIcon } from "@/components/icons";
import { getSession } from "@/lib/session";
import { EQUIPMENT, getDriver, foundingNumber } from "@/lib/data";
import { FoundingBadge } from "@/components/founding-badge";
import { starSwitches } from "@/lib/star-program";

export const metadata = { title: "You're verified" };

function Row({ label, value, good = true }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-line py-3.5 last:border-0">
      <div className="text-[15px]">{label}</div>
      <div className={`flex items-center gap-1.5 text-sm font-semibold ${good ? "text-good" : "text-muted"}`}>
        {good ? <CheckIcon /> : null}
        {value}
      </div>
    </div>
  );
}

export default async function DonePage() {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  if (driver.status === "pending_cdl") redirect("/signup/cdl");
  if (!driver.equipment) redirect("/signup/equipment");
  const review = driver.status === "flagged";
  const founding = await foundingNumber(driver);
  const starsOn = (await starSwitches()).program;

  return (
    <StepShell>
      <div className="flex flex-col items-center gap-4 pt-10 text-center">
        <SuccessCheck />
        {founding ? <FoundingBadge n={founding} /> : null}
        <h1 className="step-title">{review ? "Almost there" : "You're a verified driver"}</h1>
        <p className="max-w-[300px] text-[15px] leading-normal text-muted">
          {review
            ? "We need a quick manual check on your CDL. You can upload now, and your statements will count once it's done."
            : founding && starsOn ? "That number is yours for good, and every statement you add earns 2 stars toward free gear. An upload takes about 30 seconds."
            : founding ? "You're one of the first drivers on FAIR HAUL, and that number is yours for good. Every upload from here takes about 30 seconds." : "You only do this once. Every upload from here takes about 30 seconds."}
        </p>
      </div>
      <div className="card flex flex-col px-[18px] py-1.5">
        <Row label="Phone number" value="Confirmed" />
        <Row label={`CDL · Class ${driver.cdlClass ?? "A"}`} value={review ? "In review" : "Verified"} good={!review} />
        <Row label="Equipment" value={EQUIPMENT[driver.equipment as keyof typeof EQUIPMENT] ?? "Not set"} good={false} />
        <Row label="CDL photo" value="Deleted" good={false} />
      </div>
      <p className="text-center text-[13px] leading-relaxed text-muted">Your settlements need to show the same name as your CDL to count.</p>
      <div className="flex-1" />
      <Link href="/upload" className="btn-primary w-full">
        Snap my first settlement
      </Link>
    </StepShell>
  );
}
