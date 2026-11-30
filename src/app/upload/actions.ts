"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession, ipHash } from "@/lib/session";
import { readSettlement, sniffType } from "@/lib/ai";
import { createUnverifiedCarrier, findCarrierByDot, findCarrierByMc, findCarrierByName, findCarriers, type CarrierSearch } from "@/lib/fmcsa";
import { parseCarrierQuery } from "@/lib/carrier-search";
import { awardForStatement } from "@/lib/star-program";
import { runStatementChecks } from "@/lib/checks";
import { devMode } from "@/lib/env";
import { EQUIPMENT } from "@/lib/data";

export type FormState = {
  error?: string | null;
  /** The statement was turned down and deleted, so the form can't be sent again. */
  refused?: boolean;
  /** The carriers that match what the driver typed, when they still have to pick one from the list. */
  carrier?: CarrierSearch & { asked: string };
};

const MAX_BYTES = 12 * 1024 * 1024;

async function currentDriver() {
  const session = await getSession();
  if (!session.driverId) redirect("/signup");
  const [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, session.driverId)).limit(1);
  if (!driver) redirect("/signup");
  if (driver.status === "pending_cdl") redirect("/signup/cdl");
  if (driver.status === "rejected") redirect("/signup/rejected");
  if (!driver.equipment) redirect("/signup/equipment");
  return driver;
}

async function ownStatement(id: string, driverId: string) {
  const [st] = await db
    .select()
    .from(schema.statements)
    .where(and(eq(schema.statements.id, id), eq(schema.statements.driverId, driverId)))
    .limit(1);
  return st ?? null;
}

export async function uploadStatement(_: FormState, form: FormData): Promise<FormState> {
  const driver = await currentDriver();

  const file = form.get("statement");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo, screenshot or PDF of your settlement." };
  if (file.size > MAX_BYTES) return { error: "That file is too large (12 MB max)." };

  // The file lives only in memory for this request. We keep its hash (to catch duplicates) and the numbers we read.
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type) return { error: "Upload a JPG, PNG or PDF." };

  const fileHash = createHash("sha256").update(bytes).digest("hex");
  const [dupe] = await db.select({ id: schema.statements.id }).from(schema.statements).where(eq(schema.statements.fileHash, fileHash)).limit(1);
  if (dupe) return { error: "This statement has already been uploaded." };

  let read;
  try {
    read = await readSettlement(bytes, type, devMode ? { driverName: driver.legalName ?? "", seed: bytes.length } : undefined);
  } catch (e) {
    console.error("Settlement read failed", e);
    return { error: "We couldn't read that statement. Try a sharper photo of the whole page, or upload the PDF." };
  }
  if (!read.isSettlement) return { error: "That doesn't look like a settlement statement. Upload the pay statement your carrier sends you." };

  // Who paid: the USDOT number on the statement, else its MC number, else a name we already know.
  // Whatever this finds, the driver sees the carrier's name on the next step and confirms it.
  const carrier =
    (read.dot ? (await findCarrierByDot(read.dot)).carrier : null) ??
    (read.mc ? await findCarrierByMc(read.mc) : null) ??
    (read.carrierName ? await findCarrierByName(read.carrierName) : null);

  const [st] = await db
    .insert(schema.statements)
    .values({
      driverId: driver.id,
      carrierId: carrier?.id ?? null,
      fileHash,
      payPeriodStart: read.payPeriodStart,
      payPeriodEnd: read.payPeriodEnd,
      payType: read.payType,
      equipment: read.equipment && read.equipment !== "other" ? read.equipment : driver.equipment ?? "dry_van",
      miles: read.miles,
      ratePerMile: read.ratePerMile,
      grossCents: read.grossCents,
      deductionsCents: read.deductionsCents,
      netCents: read.netCents,
      nameOnStatement: read.driverName,
      carrierNameOnStatement: read.carrierName,
      extracted: { ...read, dotOnStatement: read.dot },
      ipHash: await ipHash(),
    })
    .returning({ id: schema.statements.id });

  redirect(`/upload/${st.id}/confirm`);
}

const toCents = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.round(n * 100) : null;
};
const toInt = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[,\s]/g, ""));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.round(n) : null;
};

export async function confirmStatement(_: FormState, form: FormData): Promise<FormState> {
  const driver = await currentDriver();
  const st = await ownStatement(String(form.get("id")), driver.id);
  if (!st) redirect("/upload");
  if (st.status !== "pending_confirm") redirect(`/upload/${st.id}/rate`);

  // Carrier: the one read from the statement, or the one the driver picked from a search by name, MC or USDOT number.
  let carrierId = st.carrierId;
  let authorityActive: boolean | null = null;
  let carrierUnverified = false;
  let dot = String(form.get("dot") ?? "").replace(/\D/g, ""); // the carrier picked from the list
  const typed = String(form.get("carrierQuery") ?? "").trim().slice(0, 80);
  if (!dot && (typed || !carrierId)) {
    if (!typed) return { error: "Search for your carrier by name, MC number or USDOT number, then pick it from the list." };
    // Something was typed but nothing picked: show the matches. The driver confirms a carrier by its name, not by a number alone.
    const found = await findCarriers(typed);
    const asked = parseCarrierQuery(typed);
    if (found.unavailable && !found.hits.length && (asked.kind === "dot" || asked.kind === "number")) {
      dot = asked.number; // FMCSA can't be reached: take the number as a USDOT number, and the statement is held for review below
    } else {
      return { error: found.hits.length ? "Pick your carrier from the list, then continue." : null, carrier: { ...found, asked: typed } };
    }
  }
  if (dot) {
    const found = await findCarrierByDot(dot);
    if (found.carrier) {
      carrierId = found.carrier.id;
      authorityActive = found.carrier.authorityActive;
    } else if (found.unavailable) {
      // FMCSA is down or not set up yet: keep going, but hold this statement for review.
      const c = await createUnverifiedCarrier(dot, st.carrierNameOnStatement);
      carrierId = c.id;
      carrierUnverified = true;
    } else {
      return { error: "We couldn't find that USDOT number. Check it on your truck door or your paperwork." };
    }
  } else if (carrierId) {
    const [c] = await db.select().from(schema.carriers).where(eq(schema.carriers.id, carrierId)).limit(1);
    authorityActive = c?.authorityActive ?? null;
    carrierUnverified = Boolean(c && !c.isDemo && !c.fmcsaCheckedAt);
  }
  // Every path above either set the carrier or sent the driver back to the form.
  if (!carrierId) return { error: "Search for your carrier by name, MC number or USDOT number, then pick it from the list." };

  // "Fix something": the driver corrected what we read.
  const editing = form.get("mode") === "fix";
  const next = {
    payPeriodEnd: editing ? String(form.get("payPeriodEnd") || "") || st.payPeriodEnd : st.payPeriodEnd,
    payType: editing ? String(form.get("payType") || "") || st.payType : st.payType,
    equipment: editing && String(form.get("equipment") ?? "") in EQUIPMENT ? String(form.get("equipment")) : st.equipment,
    miles: editing ? toInt(form.get("miles")) : st.miles,
    netCents: editing ? toCents(form.get("net")) : st.netCents,
  };
  const changedNumbers =
    editing &&
    ((next.netCents ?? 0) !== (st.netCents ?? 0) || (next.miles ?? 0) !== (st.miles ?? 0) || next.payPeriodEnd !== st.payPeriodEnd);

  const [sameWeek] = next.payPeriodEnd
    ? await db
        .select({ id: schema.statements.id })
        .from(schema.statements)
        .where(
          and(
            eq(schema.statements.driverId, driver.id),
            eq(schema.statements.carrierId, carrierId),
            eq(schema.statements.payPeriodEnd, next.payPeriodEnd),
            ne(schema.statements.id, st.id),
            inArray(schema.statements.status, ["verified", "flagged"]),
          ),
        )
        .limit(1)
    : [];

  const extracted = (st.extracted ?? {}) as { mileagePayCents?: number | null; looksEdited?: boolean };
  const result = runStatementChecks(
    {
      nameOnStatement: st.nameOnStatement,
      payPeriodStart: st.payPeriodStart,
      payPeriodEnd: next.payPeriodEnd,
      payType: next.payType,
      miles: next.miles,
      ratePerMile: st.ratePerMile,
      grossCents: editing ? null : st.grossCents, // after a manual fix, the original gross no longer applies
      deductionsCents: editing ? null : st.deductionsCents,
      netCents: next.netCents,
      mileagePayCents: editing ? null : extracted.mileagePayCents ?? null,
    },
    {
      driverLegalName: driver.legalName ?? "",
      carrierFound: true,
      carrierAuthorityActive: authorityActive,
      duplicateFile: false,
      sameWeekAlreadyUploaded: Boolean(sameWeek),
      documentLooksEdited: Boolean(extracted.looksEdited),
      driverEdited: Boolean(changedNumbers),
    },
  );
  if (result.rejectReason) {
    await db.delete(schema.statements).where(eq(schema.statements.id, st.id));
    return { error: result.rejectReason, refused: true };
  }

  const flags = [...result.flags];
  if (driver.status === "flagged") flags.push("driver_in_review");
  if (carrierUnverified) flags.push("carrier_unverified");

  // Burst hold: lots of uploads for one carrier from brand-new accounts in 48 hours.
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.statements)
    .innerJoin(schema.drivers, eq(schema.statements.driverId, schema.drivers.id))
    .where(
      and(
        eq(schema.statements.carrierId, carrierId),
        gte(schema.statements.createdAt, new Date(Date.now() - 48 * 3_600_000)),
        gte(schema.drivers.createdAt, new Date(Date.now() - 7 * 86_400_000)),
        eq(schema.drivers.isDemo, false),
      ),
    );
  if (n >= 10) flags.push("burst_hold");

  await db
    .update(schema.statements)
    .set({
      carrierId,
      payPeriodEnd: next.payPeriodEnd,
      payType: next.payType,
      equipment: next.equipment,
      miles: next.miles,
      netCents: next.netCents,
      driverEdited: Boolean(changedNumbers),
      status: flags.length ? "flagged" : "verified",
      flagReasons: flags,
      confirmedAt: new Date(),
    })
    .where(eq(schema.statements.id, st.id));

  // Stars for a verified statement (founding drivers, recent pay weeks). A statement held for review earns when the
  // owner approves it. A problem here must never stop the upload itself.
  if (!flags.length) await awardForStatement(st.id).catch((e) => console.error("Star award failed", e));

  redirect(`/upload/${st.id}/rate`);
}

const ANSWERS = {
  payAsPromised: ["yes", "mostly", "no"],
  homeTime: ["yes", "sometimes", "no"],
  detentionPay: ["yes", "sometimes", "no"],
  layoverPay: ["yes", "sometimes", "no"],
  equipment: ["good", "ok", "bad"],
} as const;

export async function rateStatement(_: FormState, form: FormData): Promise<FormState> {
  const driver = await currentDriver();
  const st = await ownStatement(String(form.get("id")), driver.id);
  if (!st || !st.carrierId) redirect("/upload");
  if (st.status === "pending_confirm") redirect(`/upload/${st.id}/confirm`);

  const pick = <K extends keyof typeof ANSWERS>(k: K) => {
    const v = String(form.get(k) ?? "");
    return (ANSWERS[k] as readonly string[]).includes(v) ? v : null;
  };
  const payAsPromised = pick("payAsPromised");
  const homeTime = pick("homeTime");
  const detentionPay = pick("detentionPay");
  const layoverPay = pick("layoverPay");
  const equipment = pick("equipment");
  if (!payAsPromised || !homeTime || !detentionPay || !layoverPay || !equipment) return { error: "Answer all five, or skip for now." };

  await db
    .insert(schema.ratings)
    .values({ statementId: st.id, driverId: driver.id, carrierId: st.carrierId, payAsPromised, homeTime, detentionPay, layoverPay, equipment })
    .onConflictDoUpdate({ target: schema.ratings.statementId, set: { payAsPromised, homeTime, detentionPay, layoverPay, equipment } });

  redirect(`/upload/${st.id}/result`);
}

export async function discardStatement(form: FormData) {
  const driver = await currentDriver();
  const st = await ownStatement(String(form.get("id")), driver.id);
  if (st && st.status === "pending_confirm") await db.delete(schema.statements).where(eq(schema.statements.id, st.id));
  redirect("/upload");
}
