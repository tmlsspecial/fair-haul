import { and, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyKey } from "./names";
import { hasFmcsaWebkey } from "./env";
import {
  CENSUS_FIELDS,
  censusDockets,
  censusInt,
  censusWhere,
  dropShortWords,
  hitFromCensus,
  parseCarrierQuery,
  sortHits,
  type CarrierHit,
  type CarrierQuery,
  type CensusRow,
} from "./carrier-search";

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
  /** The carrier's MC number (digits), when the source lists one. */
  mc: string | null;
};

/**
 * Source 1 (primary, no key): the FMCSA Company Census File on the DOT open-data portal.
 * https://data.transportation.gov/d/az4n-8mr2 — refreshed daily from a 24-hour-old database.
 * Optional FMCSA_SOCRATA_APP_TOKEN raises the rate limit (free signup on data.transportation.gov).
 */
// FMCSA_CENSUS_URL points the lookups at a stand-in copy of the file. Only the local checks in scripts/qa set it.
const CENSUS_URL = process.env.FMCSA_CENSUS_URL || "https://data.transportation.gov/resource/az4n-8mr2.json";

function censusHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.FMCSA_SOCRATA_APP_TOKEN) headers["X-App-Token"] = process.env.FMCSA_SOCRATA_APP_TOKEN;
  return headers;
}

async function fetchCensus(dot: string): Promise<FmcsaRecord | null | "unavailable"> {
  const params = new URLSearchParams({ dot_number: dot, $select: CENSUS_FIELDS, $limit: "1" });
  const res = await fetch(`${CENSUS_URL}?${params}`, {
    headers: censusHeaders(),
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
    powerUnits: censusInt(r.power_units),
    mc: censusDockets(r).find((d) => d.startsWith("MC "))?.slice(3) ?? null,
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
      mc: null,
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
      // Only when the source lists one, so a lookup without it never wipes an MC number we already hold.
      ...(record.mc ? { mc: record.mc } : {}),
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

/** Biggest active fleets first: a driver is likelier to work for one, and it puts the well-known name on top. */
const BIGGEST_FIRST = "status_code ASC, power_units::number DESC";

/** Rows of the census file that match. "unavailable" = FMCSA could not be asked, which is not the same as no match. */
async function searchCensus(q: CarrierQuery, limit: number, ordered = true): Promise<CensusRow[] | "unavailable"> {
  const where = censusWhere(q);
  if (!where) return [];
  const params = new URLSearchParams({ $select: CENSUS_FIELDS, $where: where, $limit: String(limit) });
  if (ordered) params.set("$order", BIGGEST_FIRST);
  const res = await fetch(`${CENSUS_URL}?${params}`, { headers: censusHeaders(), cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (res.ok) return (await res.json()) as CensusRow[];
  // The sort turns the fleet size, which the file holds as text, into a number. If an odd value ever makes that
  // fail, the same search without the sort still finds the carrier.
  if (ordered && res.status >= 400 && res.status < 500 && res.status !== 429) return searchCensus(q, limit, false);
  console.error("FMCSA search failed", res.status);
  return "unavailable";
}

async function censusHits(q: CarrierQuery, limit: number): Promise<CarrierHit[] | "unavailable"> {
  try {
    let rows = await searchCensus(q, limit);
    const again = Array.isArray(rows) && rows.length === 0 ? dropShortWords(q) : null;
    if (again) rows = await searchCensus(again, limit);
    if (rows === "unavailable") return rows;
    return sortHits(rows.map(hitFromCensus).filter((h): h is CarrierHit => h !== null));
  } catch (e) {
    console.error("FMCSA search failed", e);
    return "unavailable";
  }
}

/** Carriers already on the site that match. They still show when FMCSA cannot be reached. */
async function knownCarriers(q: CarrierQuery): Promise<CarrierHit[]> {
  const c = schema.carriers;
  const where =
    q.kind === "dot"
      ? eq(c.dot, q.number)
      : q.kind === "docket"
        ? q.prefix === "MC"
          ? eq(c.mc, q.number)
          : null
        : q.kind === "number"
          ? or(eq(c.dot, q.number), eq(c.mc, q.number))
          : q.kind === "name"
            ? and(...q.words.map((w) => ilike(c.legalName, `%${w}%`)))
            : null;
  if (!where) return [];
  const rows = await db.select().from(c).where(where).orderBy(c.legalName).limit(5);
  return rows.map((r) => ({
    dot: r.dot,
    name: r.legalName,
    dba: null,
    city: r.city,
    state: r.state,
    active: r.authorityActive,
    trucks: r.powerUnits,
    dockets: r.mc ? [`MC ${r.mc}`] : [],
  }));
}

export type CarrierSearch = {
  hits: CarrierHit[];
  /** There were more matches than the ones listed. */
  more: boolean;
  /** FMCSA could not be asked, so the list may be missing carriers. */
  unavailable: boolean;
  /** False when the text was nothing to search for (empty, one letter, only "Inc"). */
  understood: boolean;
};

/**
 * Find carriers by name, MC number or USDOT number: the ones already on the site first, then FMCSA's list
 * (every registered carrier, about 4.4 million records).
 */
export async function findCarriers(raw: string, shown = 10): Promise<CarrierSearch> {
  const q = parseCarrierQuery(raw);
  if (q.kind === "none") return { hits: [], more: false, unavailable: false, understood: false };

  const [known, census] = await Promise.all([knownCarriers(q), censusHits(q, shown * 3)]);
  const listed = census === "unavailable" ? [] : census;
  // A carrier we hold shows with FMCSA's details when FMCSA has it: they are fresher and include the docket numbers.
  const fresh = new Map(listed.map((h) => [h.dot, h]));
  const ours = new Set(known.map((h) => h.dot));
  const all = [...known.map((h) => fresh.get(h.dot) ?? h), ...listed.filter((h) => !ours.has(h.dot))];
  return { hits: all.slice(0, shown), more: all.length > shown, unavailable: census === "unavailable", understood: true };
}

/** A statement that prints an MC number but no USDOT number: the carrier, when exactly one holds that MC number. */
export async function findCarrierByMc(mcRaw: string) {
  const found = await findCarriers(`MC ${mcRaw.replace(/\D/g, "")}`);
  return found.hits.length === 1 ? (await findCarrierByDot(found.hits[0].dot)).carrier : null;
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
