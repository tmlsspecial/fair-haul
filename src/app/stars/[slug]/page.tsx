import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { StepShell } from "@/components/site";
import { GearArt, Stars } from "@/components/stars";
import { getSession } from "@/lib/session";
import { getDriver } from "@/lib/data";
import { SHIP_STATES, orderBlock, type OrderBlock } from "@/lib/stars";
import { balanceOf, starSwitches, storeProducts } from "@/lib/star-program";
import { CheckoutForm } from "../forms";

export const metadata = { title: "Get your gear" };
export const dynamic = "force-dynamic";

export default async function GetItPage({ params }: { params: Promise<{ slug: string }> }) {
  const switches = await starSwitches();
  if (!switches.program) notFound();
  const session = await getSession();
  const driver = await getDriver(session.driverId);
  if (!driver) redirect("/signup");

  const { slug } = await params;
  const product = (await storeProducts()).find((p) => p.slug === slug);
  if (!product) notFound();
  const balance = await balanceOf(driver.id);
  // The size is picked on this page, so it is not part of what can be in the way yet.
  const block = orderBlock({
    member: Boolean(driver.foundingNumber) && driver.status === "verified",
    storeOpen: switches.store,
    active: product.active,
    price: product.stars,
    stock: product.stock,
    balance,
    sizes: [],
    size: null,
  });
  const WHY: Record<OrderBlock, string> = {
    not_member: "Stars are for founding drivers with a verified CDL.",
    closed: "The store isn't open yet. Your stars are safe until it is.",
    unavailable: "This item isn't available right now.",
    sold_out: "This one is out for now. Your stars are safe.",
    size: "",
    short: `You need ${product.stars - balance} more ${product.stars - balance === 1 ? "star" : "stars"} for this.`,
  };

  return (
    <StepShell step="Stars">
      <div className="flex flex-col gap-3">
        <GearArt product={product} size="lg" />
        <div className="flex flex-col gap-2">
          <h1 className="step-title">{product.name}</h1>
          <p className="text-[15.5px] leading-relaxed text-muted">{product.blurb}</p>
        </div>
      </div>
      <div className="card flex items-center justify-between gap-3 px-4 py-3.5 text-[15px]">
        <span className="text-muted">Costs</span>
        <Stars n={product.stars} className="text-fg" />
        <span className="text-muted">You have</span>
        <Stars n={balance} className="text-fg" />
      </div>
      {block ? (
        <>
          <p className="text-[15.5px] leading-relaxed text-fg">{WHY[block]}</p>
          <div className="flex-1" />
          <Link href="/stars" className="btn-primary w-full">
            Back to your stars
          </Link>
        </>
      ) : (
        <CheckoutForm slug={product.slug} stars={product.stars} sizes={product.sizes} states={SHIP_STATES} defaultName={driver.legalName ?? ""} />
      )}
    </StepShell>
  );
}
