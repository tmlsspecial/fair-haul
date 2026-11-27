"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";

const sha = (s: string) => createHash("sha256").update(s).digest();

export async function adminLogin(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 8) return { error: "Set ADMIN_PASSWORD (8+ characters) on the server first." };
  const given = String(form.get("password") ?? "");
  await new Promise((r) => setTimeout(r, 400)); // slow down guessing
  if (!timingSafeEqual(sha(given), sha(expected))) return { error: "Wrong password." };
  const session = await getSession();
  session.admin = true;
  await session.save();
  redirect("/admin");
}

async function requireAdmin() {
  const session = await getSession();
  if (!session.admin) redirect("/admin/login");
}

export async function reviewStatement(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const action = form.get("action") === "approve" ? "approve" : "reject";
  await db
    .update(schema.statements)
    .set({ status: action === "approve" ? "verified" : "rejected" })
    .where(eq(schema.statements.id, id));
  await db.insert(schema.reviewActions).values({ statementId: id, action, note: String(form.get("note") ?? "") || null });
  revalidatePath("/admin");
}

export async function reviewDriver(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const action = form.get("action") === "approve" ? "approve" : "reject";
  await db
    .update(schema.drivers)
    .set(action === "approve" ? { status: "verified", verifiedAt: new Date() } : { status: "rejected" })
    .where(eq(schema.drivers.id, id));

  if (action === "approve") {
    // Statements that were held only because the driver was in review now count.
    await db
      .update(schema.statements)
      .set({ status: "verified", flagReasons: [] })
      .where(
        and(
          eq(schema.statements.driverId, id),
          eq(schema.statements.status, "flagged"),
          sql`${schema.statements.flagReasons} = '["driver_in_review"]'::jsonb`,
        ),
      );
  } else {
    await db.update(schema.statements).set({ status: "rejected" }).where(eq(schema.statements.driverId, id));
  }
  await db.insert(schema.reviewActions).values({ driverId: id, action, note: String(form.get("note") ?? "") || null });
  revalidatePath("/admin");
}

export async function adminLogout() {
  const session = await getSession();
  session.admin = false;
  await session.save();
  redirect("/");
}
