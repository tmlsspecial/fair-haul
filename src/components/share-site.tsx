"use client";

import { useState } from "react";

/**
 * "Invite a driver": every settlement makes the rankings sharper, so make it one tap to send FAIR HAUL to
 * a driver you trust. Opens the phone's share sheet; falls back to copying the message, then to a text.
 */
export function ShareSite({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = `Drivers are ranking carriers by what they actually take home on FAIR HAUL. Add your settlement and see where your pay stands: ${window.location.origin}/?ref=share`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        /* cancelled */
      }
      return;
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
    <button type="button" onClick={share} className={`tap text-[17px] font-bold text-fg underline decoration-line-2 underline-offset-[5px] transition-colors hover:decoration-fg ${className}`}>
      {copied ? "Copied. Paste it in a text" : "Invite a driver"}
    </button>
  );
}
