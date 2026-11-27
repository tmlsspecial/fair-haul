import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyKey } from "./names";
import { hasFmcsa } from "./env";

export type CarrierLookup = {
  found: boolean;
  carrier: typeof schema.carriers.$inferSelect | null;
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
  if (!hasFmcsa) return { found: false, carrier: null };

  try {
    const res = await fetch(
      `https://mobile.fmcsa.dot.gov/qc/services/carriers/${dot}?webKey=${encodeURIComponent(process.env.FMCSA_WEBKEY!)}`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return existing ? { found: true, carrier: existing } : { found: false, carrier: null };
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
    return existing ? { found: true, carrier: existing } : { found: false, carrier: null };
  }
}

/** Fallback when a statement has no DOT printed: match the company name against carriers we already know. */
export async function findCarrierByName(name: string) {
  const key = companyKey(name);
  if (!key) return null;
  const [row] = await db.select().from(schema.carriers).where(eq(schema.carriers.nameKey, key)).limit(1);
  return row ?? null;
}
