import { and, eq, gte, lte, ilike, or, inArray, desc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import {
  aggregateCarriers,
  paySnapshot,
  stateSummaries,
  payTypeBands,
  peerComparison,
  rankCarriers,
  windowStart,
  type RankSort,
  type StatementRow,
  type RatingRow,
} from "./rankings";

export const EQUIPMENT = {
  dry_van: "DRY VAN",
  reefer: "REEFER",
  flatbed: "FLATBED",
  box_truck: "BOX TRUCK",
  car_hauler: "AUTO TRANSPORT",
  other: "OTHER",
} as const;
export const EQUIPMENT_KEYS = Object.keys(EQUIPMENT) as (keyof typeof EQUIPMENT)[];
/** Equipment in normal case for use inside sentences and headings ("Top-paying dry van carriers"). Caps are only for buttons and labels. */
export function equipmentText(key: string | null | undefined): string {
  const label = EQUIPMENT[(key ?? "dry_van") as keyof typeof EQUIPMENT] ?? "DRY VAN";
  return label.toLowerCase();
}
export type Equipment = keyof typeof EQUIPMENT;
export const PAY_TYPES: Record<string, string> = {
  cpm: "Cents per mile",
  percent: "Percentage",
  owner_op: "Owner-operator",
  hourly: "Hourly",
  other: "Other",
};

export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
  WI: "Wisconsin", WY: "Wyoming", DC: "Washington DC",
};

type Row = StatementRow & { carrierState: string | null };

/** Verified statements inside the rolling window. */
async function loadRows(filter: { equipment?: string; carrierId?: string } = {}): Promise<Row[]> {
  const conds = [eq(schema.statements.status, "verified"), gte(schema.statements.payPeriodEnd, windowStart())];
  if (filter.equipment) conds.push(eq(schema.statements.equipment, filter.equipment));
  if (filter.carrierId) conds.push(eq(schema.statements.carrierId, filter.carrierId));
  const rows = await db
    .select({
      id: schema.statements.id,
      carrierId: schema.statements.carrierId,
      driverId: schema.statements.driverId,
      netCents: schema.statements.netCents,
      miles: schema.statements.miles,
      payType: schema.statements.payType,
      equipment: schema.statements.equipment,
      payPeriodEnd: schema.statements.payPeriodEnd,
      carrierState: schema.carriers.state,
    })
    .from(schema.statements)
    .innerJoin(schema.carriers, eq(schema.statements.carrierId, schema.carriers.id))
    .where(and(...conds));
  return rows
    .filter((r) => r.carrierId && r.netCents != null && r.payPeriodEnd)
    .map((r) => ({ ...r, carrierId: r.carrierId!, netCents: r.netCents!, payPeriodEnd: r.payPeriodEnd! }));
}

async function loadRatings(carrierIds: string[]): Promise<RatingRow[]> {
  if (carrierIds.length === 0) return [];
  const since = new Date(Date.now() - 183 * 86_400_000);
  return db
    .select({
      carrierId: schema.ratings.carrierId,
      driverId: schema.ratings.driverId,
      payAsPromised: schema.ratings.payAsPromised,
      homeTime: schema.ratings.homeTime,
      detentionPay: schema.ratings.detentionPay,
      layoverPay: schema.ratings.layoverPay,
      equipment: schema.ratings.equipment,
      createdAt: schema.ratings.createdAt,
    })
    .from(schema.ratings)
    .innerJoin(schema.statements, eq(schema.ratings.statementId, schema.statements.id))
    .where(
      and(
        inArray(schema.ratings.carrierId, carrierIds),
        eq(schema.statements.status, "verified"),
        gte(schema.ratings.createdAt, since),
      ),
    );
}

export type RankingRow = Awaited<ReturnType<typeof getRankings>>["rows"][number];

export async function getRankings(opts: { state?: string | null; equipment?: string; sort?: RankSort }) {
  const equipment = opts.equipment ?? "dry_van";
  const all = await loadRows({ equipment });
  const rows = opts.state ? all.filter((r) => r.carrierState === opts.state) : all;
  const aggs = aggregateCarriers(rows, await loadRatings([...new Set(rows.map((r) => r.carrierId))]));
  const ranked = rankCarriers([...aggs.values()], opts.sort ?? "overall");

  const carriers = ranked.length
    ? await db.select().from(schema.carriers).where(inArray(schema.carriers.id, ranked.map((r) => r.carrierId)))
    : [];
  const byId = new Map(carriers.map((c) => [c.id, c]));

  // States that have at least one ranked carrier, so empty states can be greyed out.
  const allAggs = aggregateCarriers(all, []);
  const stateOf = new Map(all.map((r) => [r.carrierId, r.carrierState]));
  const statesWithData = new Set(
    [...allAggs.values()].filter((a) => a.eligible).map((a) => stateOf.get(a.carrierId)).filter(Boolean) as string[],
  );

  return {
    rows: ranked.map((r) => ({ ...r, carrier: byId.get(r.carrierId)! })),
    statesWithData,
    totalRanked: ranked.length,
  };
}

export async function getCarrierProfile(dot: string, equipmentArg?: string) {
  const [carrier] = await db.select().from(schema.carriers).where(eq(schema.carriers.dot, dot)).limit(1);
  if (!carrier) return null;
  // Default to the equipment most of this carrier's statements are for.
  const [main] = equipmentArg
    ? [{ equipment: equipmentArg }]
    : await db
        .select({ equipment: schema.statements.equipment, n: sql<number>`count(*)::int` })
        .from(schema.statements)
        .where(and(eq(schema.statements.carrierId, carrier.id), eq(schema.statements.status, "verified")))
        .groupBy(schema.statements.equipment)
        .orderBy(sql`count(*) desc`)
        .limit(1);
  const equipment = main?.equipment ?? "dry_van";

  const national = await getRankings({ equipment });
  const nationalRow = national.rows.find((r) => r.carrierId === carrier.id) ?? null;
  const stateRanks = carrier.state ? await getRankings({ equipment, state: carrier.state }) : null;
  const stateRow = stateRanks?.rows.find((r) => r.carrierId === carrier.id) ?? null;

  const rows = await loadRows({ carrierId: carrier.id, equipment });
  const agg = aggregateCarriers(rows, await loadRatings([carrier.id])).get(carrier.id) ?? null;

  return {
    carrier,
    equipment,
    agg,
    nationalRank: nationalRow?.rank ?? null,
    nationalTotal: national.totalRanked,
    stateRank: stateRow?.rank ?? null,
    stateTotal: stateRanks?.totalRanked ?? 0,
    categoryRanks: nationalRow?.categoryRanks ?? null,
    bands: payTypeBands(rows),
  };
}

export async function searchCarriers(q: string) {
  const term = q.trim();
  if (!term) return [];
  const digits = term.replace(/\D/g, "");
  return db
    .select()
    .from(schema.carriers)
    .where(
      digits.length >= 4
        ? or(eq(schema.carriers.dot, digits), eq(schema.carriers.mc, digits))
        : ilike(schema.carriers.legalName, `%${term.replace(/[%_]/g, "")}%`),
    )
    .orderBy(schema.carriers.legalName)
    .limit(25);
}

export async function getComparisonForStatement(statementId: string) {
  const [s] = await db
    .select({ st: schema.statements, carrier: schema.carriers })
    .from(schema.statements)
    .leftJoin(schema.carriers, eq(schema.statements.carrierId, schema.carriers.id))
    .where(eq(schema.statements.id, statementId))
    .limit(1);
  if (!s) return null;
  const rows = await loadRows({ equipment: s.st.equipment });
  const comparison = peerComparison(rows, {
    driverId: s.st.driverId,
    equipment: s.st.equipment,
    payType: s.st.payType,
    state: s.carrier?.state ?? null,
  });
  return { statement: s.st, carrier: s.carrier, comparison };
}

/** True once the driver has confirmed at least one statement (counted or waiting for review). Unlocks carrier take-home pay. */
export async function driverHasVerifiedStatement(driverId: string | undefined) {
  if (!driverId) return false;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.statements)
    .where(and(eq(schema.statements.driverId, driverId), inArray(schema.statements.status, ["verified", "flagged"])));
  return (row?.n ?? 0) > 0;
}

export async function getDriver(driverId: string | undefined) {
  if (!driverId) return null;
  const [d] = await db.select().from(schema.drivers).where(eq(schema.drivers.id, driverId)).limit(1);
  return d ?? null;
}

export async function getDriverStatements(driverId: string) {
  return db
    .select({ st: schema.statements, carrier: schema.carriers })
    .from(schema.statements)
    .leftJoin(schema.carriers, eq(schema.statements.carrierId, schema.carriers.id))
    .where(eq(schema.statements.driverId, driverId))
    .orderBy(desc(schema.statements.payPeriodEnd));
}

/**
 * Public homepage numbers: the national snapshot and per-state summaries.
 * Carrier names for each state's top 3 are only included when includeCarriers is true (signed-in drivers).
 */
export async function getPublicStats(opts: { equipment?: string; includeCarriers: boolean; includeCarrierPay: boolean; includeStatePay: boolean }) {
  const rows = await loadRows({ equipment: opts.equipment ?? "dry_van" });
  const ratings = await loadRatings([...new Set(rows.map((r) => r.carrierId))]);
  const snapshot = paySnapshot(rows);
  const summaries = stateSummaries(rows, ratings);

  const topIds = [...new Set(summaries.flatMap((s) => s.top.map((t) => t.carrierId)))];
  const carriers =
    opts.includeCarriers && topIds.length
      ? await db.select({ id: schema.carriers.id, dot: schema.carriers.dot, legalName: schema.carriers.legalName }).from(schema.carriers).where(inArray(schema.carriers.id, topIds))
      : [];
  const byId = new Map(carriers.map((c) => [c.id, c]));

  // Shade level 0-4 for the map, computed here so logged-out visitors get the shading without the dollar amounts.
  const published = summaries.map((s) => s.medianCents).filter((v): v is number => v != null).sort((a, b) => a - b);
  const cuts = [0.2, 0.4, 0.6, 0.8].map((q) => published[Math.min(published.length - 1, Math.floor(q * published.length))]);
  const level = (v: number | null) => (v == null || published.length === 0 ? null : cuts.filter((c) => v >= c).length);

  const states = Object.fromEntries(
    summaries.map((s) => [
      s.state,
      {
        drivers: s.drivers,
        published: s.medianCents != null,
        level: level(s.medianCents),
        medianCents: opts.includeStatePay ? s.medianCents : null,
        topCount: s.top.length,
        // Names, DOTs and pay only for signed-in drivers; logged-out visitors get nothing but the count.
        top: opts.includeCarriers
          ? s.top.map((t) => ({
              rank: t.rank,
              name: byId.get(t.carrierId)?.legalName ?? "",
              dot: byId.get(t.carrierId)?.dot ?? "",
              medianCents: opts.includeCarrierPay ? t.medianTakeHomeCents : null,
            }))
          : null,
      },
    ]),
  );
  return { snapshot, states };
}

export type PublicStateStats = Awaited<ReturnType<typeof getPublicStats>>["states"][string];

/** First 1,000 verified (non-demo) drivers are Founding Drivers. Returns their number, or null. */
export const FOUNDING_LIMIT = 1000;
export async function foundingNumber(driver: { id: string; status: string; verifiedAt: Date | null; isDemo: boolean } | null) {
  if (!driver || driver.isDemo || driver.status !== "verified" || !driver.verifiedAt) return null;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.drivers)
    .where(and(eq(schema.drivers.status, "verified"), eq(schema.drivers.isDemo, false), lte(schema.drivers.verifiedAt, driver.verifiedAt)));
  const n = row?.n ?? 0;
  return n > 0 && n <= FOUNDING_LIMIT ? n : null;
}

/** How many real verified drivers so far (for the founding-spots counter). */
export async function verifiedDriverCount() {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.drivers)
    .where(and(eq(schema.drivers.status, "verified"), eq(schema.drivers.isDemo, false)));
  return row?.n ?? 0;
}
