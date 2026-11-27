"use client";

import { useActionState } from "react";
import { adminLogin } from "../actions";
import { ErrorBox, StepShell } from "@/components/site";

export default function AdminLogin() {
  const [state, action, pending] = useActionState(adminLogin, {});
  return (
    <StepShell step="Owner only">
      <h1 className="font-display text-3xl font-bold">Review queue</h1>
      <form action={action} className="flex flex-col gap-4">
        <label htmlFor="password" className="text-[15px] font-semibold">
          Admin password
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        <ErrorBox message={state.error} />
        <button className="btn-primary" disabled={pending}>
          {pending ? "Checking…" : "Log in"}
        </button>
      </form>
    </StepShell>
  );
}
