import Link from "next/link";
import { notFound } from "next/navigation";
import { StepShell } from "@/components/site";
import { FoundingBadge } from "@/components/founding-badge";
import { GearCard, Star } from "@/components/stars";
import { InviteBox } from "@/components/invite-box";
import { getSession } from "@/lib/session";
import { getDriver } from "@/lib/data";
import { SITE_URL } from "@/lib/legal";
import { STARS, inviteLink, nextLine } from "@/lib/stars";
import { ensureCatalog, joinProgram, memberView, spotsLeft, starSwitches, storeProducts, type StarLine } from "@/lib/star-program";

export const metadata = {
  title: "Stars",
  description: "The first 1,000 drivers on FAIR HAUL earn stars for every statement and every driver they bring in. Stars get you trucker gear.",
};
export const dynamic = "force-dynamic";

const day = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });
const stars = (n: number) => (n === 1 ? "1 star" : `${n.toLocaleString("en-US")} stars`);

function lineText(l: StarLine): string {
  switch (l.kind) {
    case "statement":
      return "Statement counted";
    case "invite":
      return "A driver you invited added a statement";
    case "order":
      return l.what ?? "Gear";
    case "refund":
      return `Order cancelled: ${l.what ?? "gear"}`;
    case "reversal":
      return "Statement not counted after review";
    case "invite_back":
      return "An invite no longer counts";
    default:
      return "Stars";
  }
}

const ORDER_STATUS: Record<string, string> = { placed: "Getting packed", shipped: "Shipped", cancelled: "Cancelled, stars returned" };

/** The whole program in three lines, plus the one promise that keeps it honest. */
function HowItWorks() {
  const rows: [string, string][] = [
    [`${STARS.perStatement} stars`, "for every verified statement from the last 4 pay weeks. One statement a week earns."],
    [`${STARS.perInvite} star`, "for every driver who signs up with your link or code and adds a statement."],
    [`${STARS.minPrice} stars`, "is where the gear starts. We ship it free to any US address."],
  ];
  return (
    <section className="card flex flex-col px-4 py-1" aria-label="How stars work">
      {rows.map(([big, text]) => (
        <div key={big} className="flex items-baseline gap-3.5 border-b border-line py-3.5 last:border-0">
          <div className="num w-[74px] flex-none text-[17px] font-bold text-fg">{big}</div>
          <div className="text-[14.5px] leading-normal text-soft">{text}</div>
        </div>
      ))}
    </section>
  );
}

function SmallPrint() {
  return (
    <p className="text-[13.5px] leading-relaxed text-muted">
      You earn the same stars whatever your statement or your rating says, good pay or bad. Stars have no cash value and can&rsquo;t be sold or passed on.{" "}
      <Link href="/terms#stars" className="tap">
        The full rules
      </Link>
    </p>
  );
}

export default async function StarsPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const switches = await starSwitches();
  if (!switches.program) notFound();
  await ensureCatalog();

  const session = await getSession();
  let driver = await getDriver(session.driverId);
  // A verified driver who is missing their number or their invite code gets it the first time they open this page.
  if (driver && driver.status === "verified" && !driver.isDemo && (!driver.foundingNumber || !driver.inviteCode)) {
    await joinProgram(driver.id);
    driver = await getDriver(driver.id);
  }
  const [gear, left, { order }] = await Promise.all([storeProducts(), spotsLeft(), searchParams]);
  const member = driver?.foundingNumber && driver.status === "verified" ? await memberView(driver) : null;

  const gearList = (balance: number | null, canOrder: boolean) =>
    gear.length ? (
      <section className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[17px] font-semibold text-fg">The gear</h2>
          <p className="text-[13.5px] leading-normal text-muted">The pictures show the kind of item. Brand and color can differ.</p>
        </div>
        <ul className="flex flex-col gap-2.5">
          {gear.map((p) => (
            <GearCard key={p.id} product={p} balance={balance} canOrder={canOrder} storeOpen={switches.store} />
          ))}
        </ul>
      </section>
    ) : null;

  // Not a member: a visitor, a driver still being checked, or a driver who joined after the 1,000 spots were gone.
  if (!driver || !member) {
    const waiting = driver && driver.status !== "verified";
    const full = driver ? !waiting : left === 0;
    return (
      <StepShell step="Stars">
        <div className="flex flex-col gap-2">
          <h1 className="step-title">{full ? "The founding spots are taken." : "The first 1,000 drivers earn stars."}</h1>
          <p className="text-[15.5px] leading-relaxed text-muted">
            {full
              ? "Stars were for the first 1,000 drivers on FAIR HAUL. Your statements still count toward the rankings, and they still unlock what carriers really pay."
              : waiting
                ? "Your stars start as soon as your CDL check is done. Here is what you will earn."
                : "Upload your settlement each week and bring other drivers in. Stars get you trucker gear, shipped free. No card, no catch."}
          </p>
          {!full && !driver ? (
            <p className="text-[15px] font-semibold text-fg">
              {left.toLocaleString("en-US")} of {STARS.founders.toLocaleString("en-US")} founding spots left.
            </p>
          ) : null}
        </div>
        {full ? null : <HowItWorks />}
        {full ? null : gearList(null, false)}
        <div className="flex-1" />
        {driver ? (
          <Link href="/upload" className="btn-primary w-full">
            Upload this week
          </Link>
        ) : (
          <Link href="/signup" className="btn-primary w-full">
            Sign up free
          </Link>
        )}
        {full ? null : <SmallPrint />}
      </StepShell>
    );
  }

  const justOrdered = member.orders.find((o) => String(o.number) === order);
  const code = driver.inviteCode;

  return (
    <StepShell step="Stars">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="step-title">Your stars</h1>
        <FoundingBadge n={driver.foundingNumber!} size="sm" />
      </div>

      {justOrdered ? (
        <div role="status" className="rounded-2xl border border-good/40 bg-card px-4 py-3.5 text-[15px] leading-normal text-fg">
          <strong className="font-semibold">Order #{justOrdered.number} is in.</strong> {justOrdered.productName}
          {justOrdered.size ? `, size ${justOrdered.size}` : ""} ships to the address you gave. We erase that address 60 days after it ships.
        </div>
      ) : null}

      <section className="card flex flex-col gap-2 p-5" aria-label="Your balance">
        <div className="flex items-center gap-3">
          <Star size={34} />
          <div className="num text-[52px] font-bold leading-none text-fg">{member.balance.toLocaleString("en-US")}</div>
          <div className="self-end pb-1.5 text-[15px] text-muted">{member.balance === 1 ? "star" : "stars"}</div>
        </div>
        <p className="text-[14.5px] leading-normal text-soft">
          {!gear.length ? "The gear is being picked. Your stars are safe until it is here." : (nextLine(member.balance, gear) ?? "You can get anything in the store.")}
          {gear.length && !switches.store ? " The store opens soon; your stars are safe until then." : ""}
        </p>
      </section>

      <HowItWorks />

      {code ? (
        <section className="flex flex-col gap-3 rounded-[22px] border border-coral/30 bg-action-soft p-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-[22px] font-bold leading-tight text-fg">Bring a driver in, get a star</h2>
            <p className="text-[15px] leading-normal text-soft">
              {member.invites.joined === 0
                ? "Nobody has signed up with your link yet. You get the star when they add their first statement."
                : `${member.invites.joined === 1 ? "1 driver has" : `${member.invites.joined} drivers have`} signed up with your link or code. ${
                    member.invites.counted === 0 ? "None has added a statement yet." : `${member.invites.counted} added a statement: ${stars(member.invites.counted * STARS.perInvite)} for you.`
                  }`}
            </p>
          </div>
          <InviteBox link={inviteLink(SITE_URL, code)} code={code} />
        </section>
      ) : null}

      {gearList(member.balance, switches.store)}

      {member.orders.length ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[17px] font-semibold text-fg">Your orders</h2>
          <ul className="card flex flex-col px-4 py-1">
            {member.orders.map((o) => (
              <li key={o.id} className="flex flex-col gap-0.5 border-b border-line py-3.5 last:border-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-semibold text-fg [overflow-wrap:anywhere]">
                    {o.productName}
                    {o.size ? ` (${o.size})` : ""}
                  </span>
                  <span className="num flex-none text-[13.5px] text-muted">#{o.number}</span>
                </div>
                <div className="text-[13.5px] text-muted">
                  {ORDER_STATUS[o.status] ?? o.status} · {day(o.closedAt ?? o.placedAt)}
                  {o.status === "shipped" && o.tracking ? ` · Tracking ${o.tracking}` : ""}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {member.history.length ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-[17px] font-semibold text-fg">Your star history</h2>
          <ul className="card flex flex-col px-4 py-1">
            {member.history.map((l, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 border-b border-line py-3 last:border-0">
                <span className="text-[14.5px] text-soft [overflow-wrap:anywhere]">
                  {lineText(l)} <span className="text-muted">· {day(l.at)}</span>
                </span>
                <span className={`num flex-none text-[15px] font-bold ${l.stars < 0 ? "text-muted" : "text-fg"}`}>
                  {l.stars > 0 ? "+" : "−"}
                  {Math.abs(l.stars)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex-1" />
      <Link href="/upload" className="btn-primary w-full">
        Upload this week
      </Link>
      <SmallPrint />
    </StepShell>
  );
}
