"use client";

import { TruckLoader } from "@/components/truck";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { uploadStatement, confirmStatement, rateStatement, type FormState } from "./actions";
import { ErrorBox } from "@/components/site";
import { UploadIcon } from "@/components/icons";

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
  needsDot: boolean;
  dotOnStatement?: string | null;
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

export function ConfirmForm(p: ConfirmProps) {
  const [state, action, pending] = useActionState(confirmStatement, initial);
  const [fixing, setFixing] = useState(false);

  return (
    <form action={action} className="relative flex flex-1 flex-col gap-5">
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

      {(p.needsDot || fixing) && !state.refused ? (
        <Field
          label={
            p.needsDot
              ? p.dotOnStatement
                ? "Your carrier's USDOT number (we read this one, check it against your paperwork)"
                : "Your carrier's USDOT number (we couldn't read it)"
              : `Carrier USDOT number (leave blank to keep ${p.carrierLabel ?? "it"})`
          }
          name="dot"
          inputMode="numeric"
          required={p.needsDot}
          defaultValue={p.needsDot ? p.dotOnStatement ?? "" : ""}
        />
      ) : null}

      <ErrorBox message={state.error} />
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
