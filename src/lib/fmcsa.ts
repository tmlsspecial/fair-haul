import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyKey } from "./names";
import { hasFmcsa } from "./env";

export type CarrierLookup = {
  found: boolean;
  carrier: typeof schema.carriers.$inferSelect | null;
  /** True when FMCSA couldn't be asked (no key, or it was down), so "not found" doesn't mean the DOT is fake. */
  unavailable?: boolean;
};

type QcCarrier = {
  dotNumber?: number;
  legalName?: string;
  dbaName?: string;
  phyState?: string;
  phyCity?: string;
  allowedToOperate?: string; // "Y" | "N"
  totalPowerUnits?: number;
};

/** Look a carrier up by DOT: our table first, then FMCSA QCMobile (refreshed every 30 days). */
export async function findCarrierByDot(dotRaw: string): Promise<CarrierLookup> {
  const dot = dotRaw.replace(/\D/g, "");
  if (!dot) return { found: false, carrier: null };

  const [existing] = await db.select().from(schema.carriers).where(eq(schema.carriers.dot, dot)).limit(1);
  const fresh = existing?.fmcsaCheckedAt && Date.now() - existing.fmcsaCheckedAt.getTime() < 30 * 86_400_000;
  if (existing && (fresh || existing.isDemo || !hasFmcsa)) return { found: true, carrier: existing };
  if (!hasFmcsa) return { found: false, carrier: null, unavailable: true };

  try {
    const res = await fetch(
      `https://mobile.fmcsa.dot.gov/qc/services/carriers/${dot}?webKey=${encodeURIComponent(process.env.FMCSA_WEBKEY!)}`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return existing ? { found: true, carrier: existing } : { found: false, carrier: null, unavailable: res.status >= 500 || res.status === 401 || res.status === 403 };
    const json = (await res.json()) as { content?: { carrier?: QcCarrier } };
    const c = json.content?.carrier;
    if (!c?.legalName) return existing ? { found: true, carrier: existing } : { found: false, carrier: null };

    const values = {
      dot,
      legalName: c.legalName.trim(),
      nameKey: companyKey(c.dbaName || c.legalName),
      state: c.phyState ?? null,
      city: c.phyCity ?? null,
      authorityActive: c.allowedToOperate ? c.allowedToOperate === "Y" : null,
      powerUnits: c.totalPowerUnits ?? null,
      fmcsaCheckedAt: new Date(),
    };
    const [row] = await db
      .insert(schema.carriers)
      .values(values)
      .onConflictDoUpdate({ target: schema.carriers.dot, set: values })
      .returning();
    return { found: true, carrier: row };
  } catch (e) {
    console.error("FMCSA lookup failed", e);
    return existing ? { found: true, carrier: existing } : { found: false, carrier: null, unavailable: true };
  }
}

/** Fallback when a statement has no DOT printed: match the company name against carriers we already know. */
export async function findCarrierByName(name: string) {
  const key = companyKey(name);
  if (!key) return null;
  const [row] = await db.select().from(schema.carriers).where(eq(schema.carriers.nameKey, key)).limit(1);
  return row ?? null;
}

/**
 * Fallback when FMCSA can't be reached: save the carrier from what the statement says.
 * It stays unverified (no fmcsaCheckedAt) and every statement for it goes to the review queue
 * until FMCSA confirms the DOT on a later lookup.
 */
export async function createUnverifiedCarrier(dotRaw: string, name: string | null) {
  const dot = dotRaw.replace(/\D/g, "");
  const legalName = (name ?? "").trim() || `USDOT ${dot}`;
  const [row] = await db
    .insert(schema.carriers)
    .values({ dot, legalName, nameKey: companyKey(legalName), authorityActive: null })
    .onConflictDoNothing({ target: schema.carriers.dot })
    .returning();
  if (row) return row;
  const [existing] = await db.select().from(schema.carriers).where(eq(schema.carriers.dot, dot)).limit(1);
  return existing;
}
