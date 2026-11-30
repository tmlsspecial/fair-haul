"use client";

import { useState } from "react";
import { inviteMessage } from "@/lib/invite-code";

/**
 * Growth loop on the result page: a carrier is ranked once enough statements from enough drivers
 * are in, so ask this driver to send it to coworkers. Opens the phone's share sheet or a text
 * message; falls back to copy. The bar counts statements, which is what a carrier usually still needs.
 */
export function InviteDrivers({
  inviteCode = null,
  carrier,
  drivers,
  needDrivers,
  statements,
  needStatements,
  weeks,
  ranked,
}: {
  /** A founding driver's own code: the link then credits them, and they earn a star when the friend adds a statement. */
  inviteCode?: string | null;
  carrier: string;
  drivers: number;
  needDrivers: number;
  statements: number;
  needStatements: number;
  weeks: number;
  ranked: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const driversLeft = Math.max(needDrivers - drivers, 0);
  const filled = Math.min(statements, needStatements);
  const share = async () => {
    const link = `${window.location.origin}/?ref=invite${inviteCode ? `.${inviteCode.toLowerCase()}` : ""}`;
    const text = inviteMessage({ link, carrier, rewarded: Boolean(inviteCode) });
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* cancelled */
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `sms:?&body=${encodeURIComponent(text)}`;
    }
  };
  const rule = `A carrier is ranked at ${needStatements} statements from at least ${needDrivers} drivers in the last ${weeks} weeks.`;
  return (
    <section className="flex flex-col gap-3 rounded-[22px] border border-coral/30 bg-action-soft p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[22px] font-bold leading-tight text-fg">
          {ranked ? `Help keep ${carrier}\u2019s rank honest` : `Get ${carrier} ranked`}
        </h2>
        <p className="text-[15px] leading-normal text-soft">
          {ranked
            ? "The more drivers report, the harder the numbers are to argue with. Send this to drivers you know."
            : driversLeft > 0
              ? `${rule} ${drivers <= 1 ? "You\u2019re the first driver in." : `${drivers} drivers so far.`} Send this to ${driversLeft === 1 ? "one more driver" : `${driversLeft} drivers`} you know there.`
              : `${rule} ${drivers} drivers are in, and every one who adds a statement gets it there sooner. Send this to drivers you know there.`}
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={share} className="btn-primary flex-1 !min-h-12">
          {copied ? "Copied. Paste it in a text" : "Text it to a driver"}
        </button>
      </div>
      {inviteCode ? <p className="text-[13.5px] leading-normal text-muted">You get 1 star when they add their first statement.</p> : null}
      {ranked ? null : (
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: needStatements }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < filled ? "bg-coral" : "bg-coral/20"}`} />
          ))}
        </div>
      )}
      <p className="font-mono text-[13px] text-soft">
        {ranked
          ? `${statements} statements from ${drivers} drivers in the last ${weeks} weeks`
          : `${filled} of ${needStatements} statements in the last ${weeks} weeks`}
      </p>
    </section>
  );
}
