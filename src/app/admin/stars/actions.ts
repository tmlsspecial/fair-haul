"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { checkPrice } from "@/lib/stars";
import { cancelOrder, shipOrder, switchProgram, switchStore } from "@/lib/star-program";

async function requireAdmin() {
  const session = await getSession();
  if (!session.admin) redirect("/admin/login");
}

const done = (note?: string): never => {
  revalidatePath("/admin/stars");
  revalidatePath("/stars");
  redirect(note ? `/admin/stars?note=${note}` : "/admin/stars");
};

export async function setProgram(form: FormData) {
  await requireAdmin();
  await switchProgram(form.get("to") === "on");
  done();
}

export async function setStore(form: FormData) {
  await requireAdmin();
  const ok = await switchStore(form.get("to") === "on");
  done(ok ? undefined : "no-items");
}

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Change one item: its name, its line, its star price, how many are on the shelf, its sizes, and whether drivers see it. */
export async function saveProduct(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const name = text(form.get("name"), 80);
  const blurb = text(form.get("blurb"), 140);
  const stars = checkPrice(String(form.get("stars") ?? ""));
  const stockText = String(form.get("stock") ?? "").trim();
  if (!name || !blurb) return done("name");
  if (stars === "bad") return done("price");
  if (stockText && !/^\d{1,5}$/.test(stockText)) return done("stock");
  const sizes = String(form.get("sizes") ?? "")
    .split(",")
    .map((s) => text(s, 8))
    .filter(Boolean)
    .slice(0, 10);
  await db
    .update(schema.products)
    .set({ name, blurb, stars, stock: stockText ? Number(stockText) : null, sizes, active: form.get("active") === "on" })
    .where(eq(schema.products.id, id));
  done("saved");
}

export async function addProduct(form: FormData) {
  await requireAdmin();
  const name = text(form.get("name"), 80);
  const blurb = text(form.get("blurb"), 140);
  const kind = ["tools", "cab", "load", "wear"].includes(String(form.get("kind"))) ? String(form.get("kind")) : "tools";
  if (!name || !blurb) return done("name");
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item";
  const n = await db.$count(schema.products);
  // New items start hidden and unpriced: nothing shows to drivers until it has a star price and is ticked.
  await db.insert(schema.products).values({ slug: `${base}-${n + 1}`, name, blurb, kind, sort: n + 1 });
  done("added");
}

export async function markShipped(form: FormData) {
  await requireAdmin();
  await shipOrder(String(form.get("id")), text(form.get("tracking"), 60) || null);
  done("shipped");
}

export async function cancelStoreOrder(form: FormData) {
  await requireAdmin();
  await cancelOrder(String(form.get("id")));
  done("cancelled");
}
