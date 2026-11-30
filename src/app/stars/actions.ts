"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { checkAddress, type Address } from "@/lib/stars";
import { placeOrder, type OrderResult } from "@/lib/star-program";

export type RedeemState = {
  error?: string | null;
  /** Which address lines need fixing. */
  errors?: Partial<Record<keyof Address, string>>;
  /** What was typed, so a mistake in one line doesn't empty the others. */
  values?: Record<string, string>;
};

const WHY: Record<Exclude<OrderResult, { ok: true }>["why"], string> = {
  not_member: "Stars are for founding drivers with a verified CDL.",
  closed: "The store isn't open right now. Your stars are safe.",
  unavailable: "That item isn't available any more. Your stars were not used.",
  gone: "That item isn't available any more. Your stars were not used.",
  sold_out: "That item just sold out. Your stars were not used.",
  size: "Pick a size.",
  short: "You don't have enough stars for that yet.",
};

/** Spend stars on one item. This is the only place the site asks for a home address. */
export async function redeem(_: RedeemState, form: FormData): Promise<RedeemState> {
  const session = await getSession();
  if (!session.driverId) redirect("/signup");

  const values = Object.fromEntries(["name", "line1", "line2", "city", "state", "zip", "size"].map((k) => [k, String(form.get(k) ?? "").slice(0, 120)]));
  const checked = checkAddress(values);
  if (!checked.ok) return { error: "Fix the lines marked in red above.", errors: checked.errors, values };

  const result = await placeOrder(session.driverId, String(form.get("slug") ?? ""), values.size || null, checked.address);
  if (!result.ok) return { error: WHY[result.why], values };

  revalidatePath("/stars");
  redirect(`/stars?order=${result.number}`);
}
