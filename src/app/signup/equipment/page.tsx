import { redirect } from "next/navigation";
import { StepShell, Progress } from "@/components/site";
import { getSession } from "@/lib/session";
import { EQUIPMENT, getDriver } from "@/lib/data";
import { EquipmentForm } from "../forms";

export const metadata = { title: "What do you run?" };

const HINTS: Record<string, string> = {
  dry_van: "53' van, general freight",
  reefer: "Refrigerated trailer",
  flatbed: "Flatbed, step deck, open deck",
  box_truck: "Straight truck / box truck",
  car_hauler: "Car hauler, open or enclosed",
  other: "Tanker, intermodal, hotshot, dump, and more",
};

export default async function EquipmentPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");
  if (driver.status === "pending_cdl") redirect("/signup/cdl");
  const { next } = await searchParams;
  const changing = Boolean(driver.equipment);

  return (
    <StepShell step={changing ? "Your equipment" : "Verify · 3 of 3"}>
      {changing ? null : <Progress total={3} done={3} />}
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] text-brand">What do you run?</h1>
        <p className="text-[15px] leading-normal text-muted">
          We compare your pay with drivers who run the same equipment. You can change this anytime.
        </p>
      </div>
      <EquipmentForm
        options={Object.entries(EQUIPMENT).map(([value, label]) => ({ value, label, hint: HINTS[value] ?? "" }))}
        current={driver.equipment}
        next={next === "upload" || changing ? "upload" : undefined}
      />
    </StepShell>
  );
}
