"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { firstTouch, type Touch } from "@/lib/visit-source";

/**
 * Counts a visit once per browser tab, with no cookie and nothing that identifies the visitor.
 * The only thing kept on the device is a short note in the tab's temporary storage: how the visit arrived
 * (for example "instagram") and the kind of page it started on. Closing the tab erases it.
 */

const KEY = "fh_visit";
type VisitNote = Touch & { su?: 1 };

/** Used when the browser refuses tab storage, so a visit is still counted only once per page load. */
let memory: VisitNote | null = null;

/** The note for this tab, or null before the first page has been counted. */
export function readVisitNote(): VisitNote | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as VisitNote;
  } catch {}
  return memory;
}

function save(note: VisitNote) {
  memory = note;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(note));
  } catch {}
}

function send(e: "visit_started" | "signup_viewed", note: Touch) {
  try {
    void fetch("/api/visit", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ e, src: note.source, cmp: note.campaign, land: note.landing }),
    }).catch(() => {});
  } catch {}
}

export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    let note = readVisitNote();
    if (!note) {
      note = firstTouch({ href: window.location.href, referrer: document.referrer, userAgent: navigator.userAgent });
      save(note);
      send("visit_started", note);
    }
    if (pathname.startsWith("/signup") && !note.su) {
      save({ ...note, su: 1 });
      send("signup_viewed", note);
    }
  }, [pathname]);

  return null;
}
