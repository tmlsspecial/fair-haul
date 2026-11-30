"use client";

import { useActionState } from "react";
import { redeem, type RedeemState } from "./actions";
import { ErrorBox } from "@/components/site";

const initial: RedeemState = {};

type Props = { slug: string; stars: number; sizes: string[]; states: string[]; defaultName: string };

/** The checkout: a size if the item has sizes, and where to ship it. Nothing here is asked for anywhere else. */
export function CheckoutForm(p: Props) {
  const [state, action, pending] = useActionState(redeem, initial);
  const v = state.values ?? {};
  const line = (name: "name" | "line1" | "line2" | "city" | "zip", label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm text-muted">
        {label}
      </label>
      <input
        id={name}
        name={name}
        defaultValue={v[name] ?? (name === "name" ? p.defaultName : "")}
        className="field"
        aria-invalid={state.errors?.[name] ? true : undefined}
        aria-describedby={state.errors?.[name] ? `${name}-error` : undefined}
        {...extra}
      />
      {state.errors?.[name] ? (
        <p id={`${name}-error`} className="text-sm text-bad">
          {state.errors[name]}
        </p>
      ) : null}
    </div>
  );
  return (
    <form action={action} className="relative flex flex-1 flex-col gap-5">
      <input type="hidden" name="slug" value={p.slug} />
      {p.sizes.length ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="size" className="text-sm text-muted">
            Size
          </label>
          <select id="size" name="size" defaultValue={v.size ?? ""} className="field" required>
            <option value="" disabled>
              Pick a size
            </option>
            {p.sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-1 text-base font-semibold">Where should we ship it?</legend>
        <p className="text-sm leading-normal text-muted">US addresses only. We use this address for this order and erase it 60 days after it ships.</p>
        {line("name", "Name on the package", { autoComplete: "name", maxLength: 60 })}
        {line("line1", "Street address or PO box", { autoComplete: "address-line1", maxLength: 80 })}
        {line("line2", "Apartment, unit or lot (optional)", { autoComplete: "address-line2", maxLength: 60 })}
        {line("city", "City", { autoComplete: "address-level2", maxLength: 40 })}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="state" className="text-sm text-muted">
              State
            </label>
            <select
              id="state"
              name="state"
              defaultValue={v.state ?? ""}
              className="field"
              autoComplete="address-level1"
              aria-invalid={state.errors?.state ? true : undefined}
              aria-describedby={state.errors?.state ? "state-error" : undefined}
            >
              <option value="" disabled>
                State
              </option>
              {p.states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          {line("zip", "ZIP code", { autoComplete: "postal-code", inputMode: "numeric", maxLength: 10 })}
        </div>
        {state.errors?.state ? (
          <p id="state-error" className="text-sm text-bad">
            {state.errors.state}
          </p>
        ) : null}
      </fieldset>

      <ErrorBox message={state.error} />
      <div className="flex-1" />
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Placing your order…" : `Use ${p.stars} stars`}
      </button>
    </form>
  );
}
