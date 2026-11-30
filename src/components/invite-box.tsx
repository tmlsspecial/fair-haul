"use client";

import { useState } from "react";
import { inviteMessage } from "@/lib/invite-code";

/**
 * A founding driver's own invite link and code. The share button opens the phone's share sheet, or copies the
 * message, or opens a text message, whichever the phone can do.
 */
export function InviteBox({ link, code }: { link: string; code: string }) {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const flash = (what: "link" | "code") => {
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };
  const text = inviteMessage({ link, rewarded: true }); // this link earns the sender a star, and the message says so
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
      flash("link");
    } catch {
      window.location.href = `sms:?&body=${encodeURIComponent(text)}`;
    }
  };
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      flash("code");
    } catch {
      /* the code is on the screen to read out */
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={share} className="btn-primary w-full !min-h-12">
        {copied === "link" ? "Copied. Paste it in a text" : "Text your link to a driver"}
      </button>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-card-2 px-4 py-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-[13px] text-muted">Or tell them your code</span>
          <span className="num text-[22px] font-bold tracking-[0.18em] text-fg">{code}</span>
        </div>
        <button type="button" onClick={copyCode} className="btn-secondary !min-h-11 flex-none !px-4 !text-sm">
          {copied === "code" ? "Copied" : "Copy"}
        </button>
      </div>
      <span role="status" className="sr-only">
        {copied === "link" ? "Invite message copied" : copied === "code" ? "Invite code copied" : ""}
      </span>
    </div>
  );
}
