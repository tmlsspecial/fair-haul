"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/session";
import { awardForStatement, joinProgram, takeBackForStatement } from "@/lib/star-program";
import { reviewDecision } from "@/lib/checks";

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

/**
 * Each button in the review queue calls its action with the decision already attached ("approve" or "reject"), so the
 * decision cannot get lost on the way. It used to travel as the clicked button's own value, in a form that also had a
 * field named "id". That field name hides the form's real id from the browser code that sends the form, the button's
 * value was dropped, and the server read "no value" as "reject": every Approve click rejected. (Found Nov 30, 2026.)
 */
async function nothingDecided(what: string): Promise<never> {
  console.error(`Review queue: no decision received for a ${what}. Nothing was changed.`);
  redirect("/admin?note=nothing");
}

export async function reviewStatement(decision: string, form: FormData) {
  await requireAdmin();
  const id = String(form.get("rowId") ?? "");
  const action = reviewDecision(decision);
  if (!action || !id) return nothingDecided("statement");
  await db
    .update(schema.statements)
    .set({ status: action === "approve" ? "verified" : "rejected" })
    .where(eq(schema.statements.id, id));
  await db.insert(schema.reviewActions).values({ statementId: id, action, note: String(form.get("note") ?? "") || null });
  // Stars follow the decision: an approved statement earns, a rejected one gives back what it earned.
  await (action === "approve" ? awardForStatement(id) : takeBackForStatement(id)).catch((e) => console.error("Star update failed", e));
  revalidatePath("/admin");
}

export async function reviewDriver(decision: string, form: FormData) {
  await requireAdmin();
  const id = String(form.get("rowId") ?? "");
  const action = reviewDecision(decision);
  if (!action || !id) return nothingDecided("driver");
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
  // Stars follow the decision here too: an approved driver takes a founding spot and their released statements earn;
  // a rejected driver's statements give back anything they earned.
  try {
    const theirs = await db.select({ id: schema.statements.id, status: schema.statements.status }).from(schema.statements).where(eq(schema.statements.driverId, id));
    if (action === "approve") {
      await joinProgram(id);
      for (const s of theirs) if (s.status === "verified") await awardForStatement(s.id);
    } else {
      for (const s of theirs) await takeBackForStatement(s.id);
    }
  } catch (e) {
    console.error("Star update failed", e);
  }
  revalidatePath("/admin");
}

export async function adminLogout() {
  const session = await getSession();
  session.admin = false;
  await session.save();
  redirect("/");
}
