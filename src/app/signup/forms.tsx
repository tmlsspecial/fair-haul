"use client";

import { TruckLoader } from "@/components/truck";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { startPhone, verifyPhone, resendCode, submitCdl, setEquipment, type FormState } from "./actions";
import { ErrorBox } from "@/components/site";
import { readInvite, readVisitNote } from "@/components/visit-tracker";
import { addTouch } from "@/lib/visit-source";

const initial: FormState = {};

/** Adds how this visit arrived (for example "instagram") to a sign-up form as it is sent. */
const withVisit = (form: FormData) => {
  const invite = readInvite(); // a founding driver's invite link opened on this device earlier
  if (invite) form.set("inv", invite);
  return addTouch(form, readVisitNote());
};

/** askInvite: the star program is on, so a driver who was told a founding driver's code can type it here. */
export function PhoneForm({ askInvite = false }: { askInvite?: boolean }) {
  const [state, action, pending] = useActionState(startPhone, initial);
  return (
    <form action={(form) => action(withVisit(form))} className="relative flex flex-1 flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor="phone" className="text-[15px] font-semibold">
          Mobile number
        </label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 555-5555" required className="field" />
      </div>
      {askInvite ? (
        <details className="text-[15px]">
          <summary className="tap inline-block cursor-pointer text-muted">Have an invite code?</summary>
          <div className="mt-3 flex flex-col gap-1.5">
            <label htmlFor="invite" className="text-sm text-muted">
              Invite code from a driver (optional)
            </label>
            <input id="invite" name="invite" className="field uppercase tracking-[0.18em]" maxLength={8} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </div>
        </details>
      ) : null}
      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Sending…" : "Text me a code"}
      </button>
    </form>
  );
}

export function CodeForm({ devCode }: { devCode?: string }) {
  const [state, action, pending] = useActionState(verifyPhone, initial);
  const [resendState, resend, resending] = useActionState(resendCode, initial);
  return (
    <div className="flex flex-1 flex-col gap-5">
      {devCode ? (
        <div className="rounded-2xl border border-action/25 bg-action-soft px-4 py-3 text-sm">
          Dev mode — no text was sent. Your code is <strong className="font-display text-lg tracking-widest">{devCode}</strong>
        </div>
      ) : null}
      <form action={(form) => action(withVisit(form))} className="relative flex flex-1 flex-col gap-5">
        <label htmlFor="code" className="sr-only">
          6-digit code
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="••••••"
          required
          autoFocus
          className="field !min-h-16 text-center font-display !text-3xl tracking-[0.5em]"
        />
        <ErrorBox message={state.error ?? resendState.error} />
        {resendState.info ? <div className="text-sm text-good">{resendState.info}</div> : null}
        <div className="flex-1" />
        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "Checking…" : "Continue"}
        </button>
      </form>
      <form action={resend}>
        <button className="tap text-[15px] font-semibold text-action underline decoration-line-2 underline-offset-4" disabled={resending}>
          {resending ? "Sending…" : "Didn't get it? Send a new code"}
        </button>
      </form>
    </div>
  );
}

export function CdlForm({ devMode }: { devMode: boolean }) {
  const [state, action, pending] = useActionState(submitCdl, initial);
  const [preview, setPreview] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  return (
    <form action={action} className="relative flex flex-1 flex-col gap-5">
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="relative flex h-[240px] items-center justify-center overflow-hidden rounded-[20px] bg-card-2 text-muted"
        aria-label={preview ? "Retake CDL photo" : "Tap to take a photo of the front of your CDL"}
      >
        {["left-3.5 top-3.5 border-l-4 border-t-4 rounded-tl-[10px]", "right-3.5 top-3.5 border-r-4 border-t-4 rounded-tr-[10px]", "left-3.5 bottom-3.5 border-l-4 border-b-4 rounded-bl-[10px]", "right-3.5 bottom-3.5 border-r-4 border-b-4 rounded-br-[10px]"].map((c) => (
          <span key={c} className={`absolute h-8 w-8 border-action ${c}`} />
        ))}
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="max-h-[200px] max-w-[85%] rounded-lg object-contain" />
        ) : (
          <span className="text-[15px] font-semibold text-fg">Tap to take a photo</span>
        )}
      </button>
      <input
        ref={input}
        id="cdl"
        name="cdl"
        type="file"
        accept="image/*"
        capture="environment"
        className="pointer-events-none absolute h-px w-px opacity-0"
        required
        onChange={(e) => {
          const f = e.target.files?.[0];
          setPreview(f ? URL.createObjectURL(f) : null);
        }}
      />
      <label htmlFor="cdl" className="sr-only">
        Photo of the front of your CDL
      </label>

      <ul className="flex list-disc flex-col gap-2 pl-5 text-[15px] marker:text-muted">
        <li>All four corners in the frame</li>
        <li>No glare on your name</li>
        <li>A photo of the card, not a screenshot</li>
      </ul>

      {devMode ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="devName" className="text-[13px] text-muted">
            Dev mode: name to pretend we read (AI key not set)
          </label>
          <input id="devName" name="devName" defaultValue="John Robert Smith" className="field" />
        </div>
      ) : null}

      <label className="flex items-start gap-3 text-[13px] leading-relaxed text-muted">
        <input type="checkbox" name="consent" className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
        <span>
          I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>. FAIR HAUL reads only the printed
          text on my CDL (name, class, expiration and state). My face is never scanned or analyzed, and the photo is deleted right after the check.
        </span>
      </label>

      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? <TruckLoader label="Checking your CDL…" /> : "Verify my CDL"}
      </button>
    </form>
  );
}

export function EquipmentForm({ options, current, next }: { options: { value: string; label: string; hint: string }[]; current: string | null; next?: string }) {
  const [state, action, pending] = useActionState(setEquipment, initial);
  return (
    <form action={action} className="flex flex-1 flex-col gap-5">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <fieldset className="flex flex-col gap-2.5">
        <legend className="sr-only">Equipment</legend>
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name="equipment" value={o.value} defaultChecked={current === o.value} required className="sr-only" />
            <span className="option min-h-[60px] px-4 py-3">
              <span className="flex flex-col">
                <span className="text-base font-semibold">{o.label}</span>
                <span className="option-hint text-[13.5px] font-normal">{o.hint}</span>
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </button>
    </form>
  );
}
