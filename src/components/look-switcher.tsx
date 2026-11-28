"use client";

import { useEffect, useState } from "react";

const NAMES: Record<string, string> = { road: "1 Road", night: "2 Night", editorial: "3 Editorial", interstate: "4 Interstate" };

/** Preview-only floating control to flip between the candidate looks. Never shown on the live site. */
export function LookSwitcher({ looks }: { looks: string[] }) {
  const [look, setLook] = useState<string>("road");
  useEffect(() => {
    setLook(document.documentElement.dataset.look ?? "road");
  }, []);
  const pick = (l: string) => {
    document.documentElement.dataset.look = l;
    try {
      localStorage.setItem("fh-look", l);
    } catch {
      /* private mode */
    }
    setLook(l);
  };
  return (
    <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3" role="group" aria-label="Preview look">
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#ffffff26] bg-[#0b0f17]/90 p-1 shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)] backdrop-blur-xl">
        {looks.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => pick(l)}
            aria-pressed={look === l}
            className={`whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
              look === l ? "bg-white text-[#0b0f17]" : "text-white/70 hover:text-white"
            }`}
            style={{ fontFamily: "system-ui, sans-serif" }}
          >
            {NAMES[l] ?? l}
          </button>
        ))}
      </div>
    </div>
  );
}
