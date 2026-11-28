import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyKey } from "./names";
import { hasFmcsaWebkey } from "./env";

export type CarrierLookup = {
  found: boolean;
  carrier: typeof schema.carriers.$inferSelect | null;
  /** True when FMCSA couldn't be asked (it was down), so "not found" doesn't mean the DOT is fake. */
  unavailable?: boolean;
};

/** What we keep from either FMCSA source. */
type FmcsaRecord = {
  legalName: string;
  dbaName: string | null;
  state: string | null;
  city: string | null;
  authorityActive: boolean | null;
  powerUnits: number | null;
};

/**
 * Source 1 (primary, no key): the FMCSA Company Census File on the DOT open-data portal.
 * https://data.transportation.gov/d/az4n-8mr2 — refreshed daily from a 24-hour-old database.
 * Optional FMCSA_SOCRATA_APP_TOKEN raises the rate limit (free signup on data.transportation.gov).
 */
const CENSUS_URL = "https://data.transportation.gov/resource/az4n-8mr2.json";

type CensusRow = {
  dot_number?: string | number;
  legal_name?: string;
  dba_name?: string;
  phy_city?: string;
  phy_state?: string;
  status_code?: string; // "A" active, "I" inactive
  power_units?: string | number;
  carrier_operation?: string; // "A" interstate, "B" intrastate hazmat, "C" intrastate non-hazmat
};

function toInt(v: string | number | undefined | null): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : parseInt(String(v).replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

async function fetchCensus(dot: string): Promise<FmcsaRecord | null | "unavailable"> {
  const params = new URLSearchParams({
    dot_number: dot,
    $select: "dot_number,legal_name,dba_name,phy_city,phy_state,status_code,power_units,carrier_operation",
    $limit: "1",
  });
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.FMCSA_SOCRATA_APP_TOKEN) headers["X-App-Token"] = process.env.FMCSA_SOCRATA_APP_TOKEN;

  const res = await fetch(`${CENSUS_URL}?${params}`, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return res.status >= 500 || res.status === 429 ? "unavailable" : null;
  const rows = (await res.json()) as CensusRow[];
  const r = rows[0];
  if (!r?.legal_name) return null;
  return {
    legalName: r.legal_name.trim(),
    dbaName: r.dba_name?.trim() || null,
    state: r.phy_state?.trim() || null,
    city: r.phy_city?.trim() || null,
    // The census file says whether the USDOT record is active, not whether operating authority is granted.
    authorityActive: r.status_code ? r.status_code.trim().toUpperCase() === "A" : null,
    powerUnits: toInt(r.power_units),
  };
}

/**
 * Source 2 (optional, needs FMCSA_WEBKEY): the QCMobile API. Adds the real "allowed to operate" flag.
 * The developer portal that issues keys is often down, so nothing depends on this.
 */
type QcCarrier = {
  legalName?: string;
  dbaName?: string;
  phyState?: string;
  phyCity?: string;
  allowedToOperate?: string; // "Y" | "N"
  totalPowerUnits?: number;
};

async function fetchQcMobile(dot: string): Promise<FmcsaRecord | null> {
  if (!hasFmcsaWebkey) return null;
  try {
    const res = await fetch(
      `https://mobile.fmcsa.dot.gov/qc/services/carriers/${dot}?webKey=${encodeURIComponent(process.env.FMCSA_WEBKEY!)}`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { content?: { carrier?: QcCarrier } };
    const c = json.content?.carrier;
    if (!c?.legalName) return null;
    return {
      legalName: c.legalName.trim(),
      dbaName: c.dbaName?.trim() || null,
      state: c.phyState ?? null,
      city: c.phyCity ?? null,
      authorityActive: c.allowedToOperate ? c.allowedToOperate === "Y" : null,
      powerUnits: c.totalPowerUnits ?? null,
    };
  } catch {
    return null;
  }
}

/** Look a carrier up by DOT: our table first, then FMCSA (refreshed every 30 days). */
export async function findCarrierByDot(dotRaw: string): Promise<CarrierLookup> {
  const dot = dotRaw.replace(/\D/g, "");
  if (!dot) return { found: false, carrier: null };

  const [existing] = await db.select().from(schema.carriers).where(eq(schema.carriers.dot, dot)).limit(1);
  const fresh = existing?.fmcsaCheckedAt && Date.now() - existing.fmcsaCheckedAt.getTime() < 30 * 86_400_000;
  if (existing && (fresh || existing.isDemo)) return { found: true, carrier: existing };

  try {
    let record = await fetchCensus(dot);
    if (record === "unavailable") {
      // Open-data portal is down; try QCMobile if we have a key, otherwise report unavailable.
      const qc = await fetchQcMobile(dot);
      if (!qc) return existing ? { found: true, carrier: existing } : { found: false, carrier: null, unavailable: true };
      record = qc;
    } else if (record && hasFmcsaWebkey) {
      // Census found it; let QCMobile refine the authority flag when available.
      const qc = await fetchQcMobile(dot);
      if (qc && qc.authorityActive !== null) record.authorityActive = qc.authorityActive;
    }
    if (!record) return existing ? { found: true, carrier: existing } : { found: false, carrier: null };

    const values = {
      dot,
      legalName: record.legalName,
      nameKey: companyKey(record.dbaName || record.legalName),
      state: record.state,
      city: record.city,
      authorityActive: record.authorityActive,
      powerUnits: record.powerUnits,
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
