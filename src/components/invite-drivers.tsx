"use client";

import { useState } from "react";

/**
 * Growth loop on the result page: a carrier needs 4+ drivers to be ranked, so ask this driver
 * to send it to coworkers. Opens the phone's share sheet or a text message; falls back to copy.
 */
export function InviteDrivers({ carrier, have, need }: { carrier: string; have: number; need: number }) {
  const [copied, setCopied] = useState(false);
  const left = Math.max(need - have, 0);
  const url = typeof window === "undefined" ? "https://fairhaul.com" : window.location.origin;
  const text = `I put my settlement on FAIR HAUL to see if ${carrier} pays fair. It's free and anonymous. Takes 30 seconds: ${url}`;
  const share = async () => {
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
  return (
    <section className="flex flex-col gap-3 rounded-[22px] border border-coral/30 bg-action-soft p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[22px] font-bold leading-tight text-brand">
          {left > 0 ? `Get ${carrier} ranked` : `Help keep ${carrier}'s rank honest`}
        </h2>
        <p className="text-[14px] leading-normal text-soft">
          {left > 0
            ? `Carriers need ${need} drivers before they show up in the rankings. ${have} so far. Send this to ${left === 1 ? "one driver" : `${left} drivers`} you know there.`
            : "The more drivers report, the harder the numbers are to argue with. Send this to drivers you know."}
        </p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={share} className="btn-primary flex-1 !min-h-12">
          {copied ? "Copied. Paste it in a text" : "Text it to a driver"}
        </button>
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: need }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < have ? "bg-coral" : "bg-coral/20"}`} />
        ))}
      </div>
    </section>
  );
}
