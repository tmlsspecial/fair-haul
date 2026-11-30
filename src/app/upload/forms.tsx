"use client";

import { TruckLoader } from "@/components/truck";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { uploadStatement, confirmStatement, rateStatement, type FormState } from "./actions";
import { ErrorBox } from "@/components/site";
import { UploadIcon } from "@/components/icons";
import { hitDetail } from "@/lib/carrier-search";

const initial: FormState = {};

export function UploadForm() {
  const [state, action, pending] = useActionState(uploadStatement, initial);
  const [name, setName] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  return (
    <form action={action} className="relative flex flex-1 flex-col gap-5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f && input.current) {
            const dt = new DataTransfer();
            dt.items.add(f);
            input.current.files = dt.files;
            setName(f.name);
            setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
          }
        }}
        className="relative flex min-h-[340px] flex-col items-center justify-center gap-3 overflow-hidden rounded-[20px] border-2 border-dashed border-line-2 bg-card-2 px-5 text-center"
        aria-label={preview ? "Choose a different settlement photo" : undefined}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-[300px] max-w-full rounded-md object-contain" />
        ) : (
          <>
            <UploadIcon />
            <span className="text-base font-semibold">{name ?? "Snap or choose your settlement"}</span>
            <span className="text-sm text-muted">Photo of the paper, a screenshot, or the PDF from your email</span>
          </>
        )}
      </button>
      <label htmlFor="statement" className="sr-only">
        Settlement statement file
      </label>
      <input
        ref={input}
        id="statement"
        name="statement"
        type="file"
        accept="image/*,application/pdf"
        className="pointer-events-none absolute h-px w-px opacity-0"
        required
        onChange={(e) => {
          const f = e.target.files?.[0];
          setName(f?.name ?? null);
          setPreview(f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
        }}
      />
      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? <TruckLoader label="Reading your statement…" /> : "Upload and read it"}
      </button>
    </form>
  );
}

type ConfirmProps = {
  id: string;
  /** No carrier could be matched to the statement, so the driver has to find it. */
  needsCarrier: boolean;
  /** What we read from the statement about the carrier, to start the search with ("MC 1285010", a name, or nothing). */
  carrierPrefill: string;
  /** One line saying why we are asking. */
  carrierHelp: string;
  carrierLabel: string | null;
  payPeriodEnd: string | null;
  payType: string | null;
  miles: number | null;
  netDollars: number | null;
  payTypes: Record<string, string>;
  equipment: string;
  equipmentOptions: Record<string, string>;
  children: React.ReactNode; // the read-only summary
};

type Found = NonNullable<FormState["carrier"]>;

/**
 * Search for a carrier by name, MC number or USDOT number, and hold the one the driver picks.
 * The search runs without sending the form, so nothing else the driver typed is lost.
 */
function useCarrierFinder(prefill: string, searchOnOpen: boolean, fromServer: Found | undefined) {
  // Starting from the server's answer matters when the page's scripts never load: the form comes back already
  // holding what was typed and the matches for it.
  const [q, setQ] = useState(fromServer?.asked ?? prefill);
  const [found, setFound] = useState<Found | null>(fromServer ?? null);
  const [problem, setProblem] = useState<"slow_down" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const latest = useRef(0);

  // The form was sent with a name or number typed and nothing picked: the server answers with the matches.
  // (This is also the whole search when the page's scripts have not loaded.)
  const [seen, setSeen] = useState(fromServer);
  if (fromServer !== seen) {
    setSeen(fromServer);
    setFound(fromServer ?? null);
    setPicked(null);
  }

  const search = useCallback(async (text: string) => {
    const asked = text.trim();
    const mine = ++latest.current; // a newer search replaces an older one still on its way
    // The old list goes at once: it belongs to the last search, and a tap on it mid-search would be lost.
    setProblem(null);
    setPicked(null);
    setFound(null);
    setBusy(Boolean(asked));
    if (!asked) return;
    try {
      const res = await fetch(`/api/carriers/search?q=${encodeURIComponent(asked)}`, { headers: { Accept: "application/json" } });
      if (mine !== latest.current) return;
      if (res.status === 429) return setProblem("slow_down");
      if (!res.ok) throw new Error(`search ${res.status}`);
      const data = (await res.json()) as Omit<Found, "asked">;
      if (mine === latest.current) setFound({ ...data, asked });
    } catch {
      if (mine === latest.current) setProblem("failed");
    } finally {
      if (mine === latest.current) setBusy(false);
    }
  }, []);

  // Something about the carrier was read from the statement: look it up as the page opens.
  const opened = useRef(false);
  useEffect(() => {
    if (!searchOnOpen || !prefill || opened.current) return;
    opened.current = true;
    void search(prefill);
  }, [searchOnOpen, prefill, search]);

  return { q, setQ, found, problem, busy, picked, setPicked, search };
}

type Finder = ReturnType<typeof useCarrierFinder>;

/** What to say under the search box. "bad" lines are things the driver has to act on. */
function finderLine(f: Finder): { tone: "muted" | "bad"; text: string } | null {
  if (f.busy) return { tone: "muted", text: "Looking it up…" };
  if (f.problem === "slow_down") return { tone: "bad", text: "Too many searches in a row. Wait a minute, then try again." };
  if (f.problem === "failed") return { tone: "bad", text: "The search didn't go through. Check your signal and try again." };
  const r = f.found;
  if (!r) return null;
  if (!r.understood) return { tone: "bad", text: "Type at least two letters of the name, or the MC or USDOT number." };
  const n = r.hits.length;
  if (!n)
    return r.unavailable
      ? {
          tone: "bad",
          text: "We can't reach FMCSA's carrier list right now. Type your carrier's USDOT number in the box and continue. We'll check it when the list is back.",
        }
      : { tone: "bad", text: `No carrier found for “${r.asked}”. Check the spelling, or try the MC or USDOT number from your truck door or paperwork.` };
  const missing = r.unavailable ? " We couldn't reach FMCSA's full list just now, so some carriers may be missing." : "";
  if (r.more) return { tone: "muted", text: `Showing ${n} matches, biggest fleets first. Don't see yours? Add more of the name, or use the MC or USDOT number.${missing}` };
  return { tone: "muted", text: (n === 1 ? "1 match. Tap it if it's yours." : `${n} matches. Tap yours.`) + missing };
}

function CarrierFinder(p: { f: Finder; required: boolean; help: string; keep: string | null; disabled: boolean; onAct: () => void }) {
  const { f, required, help, keep, disabled } = p;
  const line = finderLine(f);
  const hits = f.found?.hits ?? [];
  const search = () => {
    p.onAct();
    void f.search(f.q);
  };
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 text-base font-semibold">{required ? "Who paid you?" : "Carrier"}</legend>
      <p className="text-sm leading-normal text-muted">
        {required ? help : `Not ${keep ?? "the right carrier"}? Search by name, MC number or USDOT number and pick the right one. Leave this empty to keep it.`}
      </p>
      <div className="flex gap-2.5">
        <label htmlFor="carrierQuery" className="sr-only">
          Carrier name, MC number or USDOT number
        </label>
        <input
          id="carrierQuery"
          name="carrierQuery"
          value={f.q}
          onChange={(e) => {
            f.setQ(e.target.value);
            if (!e.target.value.trim()) void f.search(""); // an emptied box takes its list with it
          }}
          onKeyDown={(e) => {
            // Enter searches. Without this it would send the whole form before a carrier is picked.
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          placeholder="Name, MC or USDOT number"
          className="field min-w-0 flex-1"
          maxLength={80}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        <button type="button" className="btn-secondary flex-none" onClick={search} disabled={f.busy || disabled}>
          Search
        </button>
      </div>
      {line ? (
        <p role="status" className={`text-sm leading-normal ${line.tone === "bad" ? "text-bad" : "text-muted"}`}>
          {line.text}
        </p>
      ) : null}
      {hits.length ? (
        <div className="flex flex-col gap-2.5">
          {hits.map((h) => (
            <label key={h.dot} className="cursor-pointer">
              <input
                type="radio"
                name="dot"
                value={h.dot}
                checked={f.picked === h.dot}
                onChange={() => {
                  p.onAct();
                  f.setPicked(h.dot);
                }}
                className="sr-only"
              />
              <span className="option min-h-[60px] px-4 py-3">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-base font-semibold [overflow-wrap:anywhere]">{h.name}</span>
                  {h.dba ? <span className="option-hint text-[13.5px] font-normal [overflow-wrap:anywhere]">Also known as {h.dba}</span> : null}
                  <span className="option-hint text-[13.5px] font-normal">
                    {hitDetail(h)}
                    {h.active === false ? " · Not active with FMCSA" : ""}
                  </span>
                </span>
              </span>
            </label>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

export function ConfirmForm(p: ConfirmProps) {
  const [state, action, pending] = useActionState(confirmStatement, initial);
  const [fixing, setFixing] = useState(false);
  const finder = useCarrierFinder(p.carrierPrefill, p.needsCarrier, state.carrier);
  const [nudged, setNudged] = useState(false);
  // The server's last message is about the carrier ("search for it", "pick one"). Once the driver has searched or
  // picked since then, it no longer describes the screen, so it comes down until the form is sent again.
  const [actedOn, setActedOn] = useState<FormState | null>(null);

  const showFinder = (p.needsCarrier || fixing) && !state.refused;
  // The matches for what is in the box are on the screen and none is picked: sending the form would only come back
  // asking for a pick. (If the text has changed since the search, the form goes, and the server looks up the new text.)
  const mustPick = showFinder && !finder.picked && Boolean(finder.found?.hits.length) && finder.found?.asked === finder.q.trim();

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!mustPick) return setNudged(false);
        e.preventDefault();
        setNudged(true);
      }}
      className="relative flex flex-1 flex-col gap-5"
    >
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="mode" value={fixing ? "fix" : "confirm"} />

      {fixing ? (
        <div className="card flex flex-col gap-4 p-[18px]">
          <div className="text-sm text-muted">Fix anything we got wrong. Changed numbers get a quick manual check before they count.</div>
          <Field label="Pay week ends" name="payPeriodEnd" type="date" defaultValue={p.payPeriodEnd ?? ""} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="payType" className="text-sm text-muted">
              Pay type
            </label>
            <select id="payType" name="payType" defaultValue={p.payType ?? "cpm"} className="field">
              {Object.entries(p.payTypes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="equipment" className="text-sm text-muted">
              Equipment
            </label>
            <select id="equipment" name="equipment" defaultValue={p.equipment} className="field">
              {Object.entries(p.equipmentOptions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <Field label="Miles" name="miles" inputMode="numeric" defaultValue={p.miles?.toString() ?? ""} />
          <Field label="Take-home (net pay) $" name="net" inputMode="decimal" defaultValue={p.netDollars?.toFixed(2) ?? ""} />
        </div>
      ) : (
        p.children
      )}

      {showFinder ? (
        <CarrierFinder
          f={finder}
          required={p.needsCarrier}
          help={p.carrierHelp}
          keep={p.carrierLabel}
          disabled={pending}
          onAct={() => {
            setActedOn(state);
            setNudged(false);
          }}
        />
      ) : null}

      <ErrorBox message={nudged && mustPick ? "Pick your carrier from the list, then continue." : actedOn === state ? null : state.error} />
      <div className="flex-1" />
      {state.refused ? (
        // The statement was turned down and nothing was saved, so the only way forward is another upload.
        <Link href="/upload" className="btn-primary w-full">
          Upload a different statement
        </Link>
      ) : (
        <div className="flex flex-col gap-2.5">
          <button className="btn-primary w-full" disabled={pending}>
            {pending ? "Checking…" : fixing ? "Save and continue" : "Yes, that's right"}
          </button>
          <button type="button" className="btn-secondary w-full" onClick={() => setFixing((f) => !f)}>
            {fixing ? "Never mind, it was right" : "Fix something"}
          </button>
        </div>
      )}
    </form>
  );
}

function Field(props: { label: string; name: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { label, name, ...rest } = props;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm text-muted">
        {label}
      </label>
      <input id={name} name={name} className="field" {...rest} />
    </div>
  );
}

const QUESTIONS = [
  { name: "payAsPromised", label: "Was your pay what they promised?", options: [["yes", "Yes"], ["mostly", "Mostly"], ["no", "No"]] },
  { name: "homeTime", label: "Did they get you home when promised?", options: [["yes", "Yes"], ["sometimes", "Sometimes"], ["no", "No"]] },
  { name: "detentionPay", label: "Do they pay detention?", options: [["yes", "Yes"], ["sometimes", "Sometimes"], ["no", "No"]] },
  { name: "layoverPay", label: "Do they pay layovers?", options: [["yes", "Yes"], ["sometimes", "Sometimes"], ["no", "No"]] },
  { name: "equipment", label: "How's the equipment?", options: [["good", "Good"], ["ok", "OK"], ["bad", "Bad"]] },
] as const;

export function RateForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(rateStatement, initial);
  return (
    <form action={action} className="flex flex-1 flex-col gap-6">
      <input type="hidden" name="id" value={id} />
      {QUESTIONS.map((q) => (
        <fieldset key={q.name} className="flex flex-col gap-2.5">
          <legend className="mb-2.5 text-base font-semibold">{q.label}</legend>
          <div className="grid grid-cols-3 gap-2">
            {q.options.map(([value, text]) => (
              <label key={value} className="cursor-pointer">
                <input type="radio" name={q.name} value={value} required className="sr-only" />
                <span className="option justify-center text-[15px]">{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Saving…" : "See how my pay compares"}
      </button>
    </form>
  );
}
