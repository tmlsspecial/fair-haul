import { median, percentile, sortAsc } from "./stats";

/** Ranking rules. Change them here and every page follows. */
export const RULES = {
  windowWeeks: 8,
  minStatements: 8,
  minDrivers: 4,
  minDriversPerPayType: 4,
  minPeersForComparison: 10,
  weights: { takeHome: 0.6, payAccuracy: 0.2, homeTime: 0.2 },
} as const;

export type StatementRow = {
  id: string;
  carrierId: string;
  driverId: string;
  netCents: number;
  payType: string | null;
  equipment: string;
  payPeriodEnd: string; // YYYY-MM-DD
};

export type RatingRow = {
  carrierId: string;
  driverId: string;
  payAsPromised: string;
  homeTime: string;
  recommend: string;
  createdAt: Date;
};

export type CarrierAggregate = {
  carrierId: string;
  statementCount: number;
  driverCount: number;
  medianTakeHomeCents: number;
  payAccuracy: number | null; // 0..1
  homeTime: number | null;
  recommend: number | null;
  recommendYes: number;
  ratingDrivers: number;
  eligible: boolean;
};

const SCORE: Record<string, number> = { yes: 1, mostly: 0.5, sometimes: 0.5, maybe: 0.5, no: 0 };

/** Each driver counts once: their own median week, then the carrier's median of those. */
function driverMedians(rows: StatementRow[]): Map<string, number> {
  const byDriver = new Map<string, number[]>();
  for (const r of rows) {
    const list = byDriver.get(r.driverId) ?? [];
    list.push(r.netCents);
    byDriver.set(r.driverId, list);
  }
  const out = new Map<string, number>();
  for (const [d, list] of byDriver) out.set(d, median(list));
  return out;
}

export function aggregateCarriers(statements: StatementRow[], ratings: RatingRow[]): Map<string, CarrierAggregate> {
  const byCarrier = new Map<string, StatementRow[]>();
  for (const s of statements) {
    const list = byCarrier.get(s.carrierId) ?? [];
    list.push(s);
    byCarrier.set(s.carrierId, list);
  }

  // One rating per driver per carrier: their most recent.
  const latestRating = new Map<string, RatingRow>();
  for (const r of ratings) {
    const key = r.carrierId + ":" + r.driverId;
    const prev = latestRating.get(key);
    if (!prev || prev.createdAt < r.createdAt) latestRating.set(key, r);
  }
  const ratingsByCarrier = new Map<string, RatingRow[]>();
  for (const r of latestRating.values()) {
    const list = ratingsByCarrier.get(r.carrierId) ?? [];
    list.push(r);
    ratingsByCarrier.set(r.carrierId, list);
  }

  const out = new Map<string, CarrierAggregate>();
  for (const [carrierId, rows] of byCarrier) {
    const medians = [...driverMedians(rows).values()];
    const rs = ratingsByCarrier.get(carrierId) ?? [];
    const avg = (key: "payAsPromised" | "homeTime" | "recommend") =>
      rs.length ? rs.reduce((sum, r) => sum + (SCORE[r[key]] ?? 0), 0) / rs.length : null;
    out.set(carrierId, {
      carrierId,
      statementCount: rows.length,
      driverCount: medians.length,
      medianTakeHomeCents: median(medians),
      payAccuracy: avg("payAsPromised"),
      homeTime: avg("homeTime"),
      recommend: avg("recommend"),
      recommendYes: rs.filter((r) => r.recommend === "yes").length,
      ratingDrivers: rs.length,
      eligible: rows.length >= RULES.minStatements && medians.length >= RULES.minDrivers,
    });
  }
  return out;
}

export type RankSort = "overall" | "take_home" | "pay_accuracy" | "home_time";

export type RankedCarrier = CarrierAggregate & {
  rank: number;
  score: number;
  categoryRanks: Record<Exclude<RankSort, "overall">, number>;
};

/** Percentile rank of each value within the list (0 = lowest, 1 = highest). Ties share a rank. */
function percentileRanks(values: number[]): number[] {
  if (values.length <= 1) return values.map(() => 1);
  const sorted = sortAsc(values);
  return values.map((v) => {
    const below = sorted.findIndex((x) => x >= v);
    const atOrBelow = sorted.length - [...sorted].reverse().findIndex((x) => x <= v);
    return ((below + atOrBelow - 1) / 2) / (sorted.length - 1);
  });
}

function rankBy(list: CarrierAggregate[], key: (a: CarrierAggregate) => number): Map<string, number> {
  const sorted = [...list].sort((x, y) => key(y) - key(x) || y.statementCount - x.statementCount);
  const ranks = new Map<string, number>();
  sorted.forEach((a, i) => ranks.set(a.carrierId, i + 1));
  return ranks;
}

/** Ranks only eligible carriers. Ads never enter this function. */
export function rankCarriers(aggs: CarrierAggregate[], sort: RankSort = "overall"): RankedCarrier[] {
  const eligible = aggs.filter((a) => a.eligible);
  if (eligible.length === 0) return [];

  const neutral = 0.5;
  const th = percentileRanks(eligible.map((a) => a.medianTakeHomeCents));
  const pa = percentileRanks(eligible.map((a) => a.payAccuracy ?? neutral));
  const ht = percentileRanks(eligible.map((a) => a.homeTime ?? neutral));
  const w = RULES.weights;
  const scores = new Map(
    eligible.map((a, i) => [a.carrierId, w.takeHome * th[i] + w.payAccuracy * pa[i] + w.homeTime * ht[i]]),
  );

  const takeHomeRanks = rankBy(eligible, (a) => a.medianTakeHomeCents);
  const accuracyRanks = rankBy(eligible, (a) => a.payAccuracy ?? -1);
  const homeRanks = rankBy(eligible, (a) => a.homeTime ?? -1);
  const overallRanks = rankBy(eligible, (a) => scores.get(a.carrierId) ?? 0);

  const primary: Record<RankSort, Map<string, number>> = {
    overall: overallRanks,
    take_home: takeHomeRanks,
    pay_accuracy: accuracyRanks,
    home_time: homeRanks,
  };

  return eligible
    .map((a) => ({
      ...a,
      rank: primary[sort].get(a.carrierId)!,
      score: scores.get(a.carrierId)!,
      categoryRanks: {
        take_home: takeHomeRanks.get(a.carrierId)!,
        pay_accuracy: accuracyRanks.get(a.carrierId)!,
        home_time: homeRanks.get(a.carrierId)!,
      },
    }))
    .sort((x, y) => x.rank - y.rank);
}

export type PayTypeBand = {
  payType: string;
  driverCount: number;
  shown: boolean;
  p25Cents: number | null;
  medianCents: number | null;
  p75Cents: number | null;
};

/** Pay ranges by driver type for a carrier profile. Small groups are hidden so no one can be identified. */
export function payTypeBands(rows: StatementRow[]): PayTypeBand[] {
  const types = ["cpm", "percent", "owner_op", "hourly", "other"];
  return types
    .map((payType) => {
      const medians = sortAsc([...driverMedians(rows.filter((r) => (r.payType ?? "other") === payType)).values()]);
      const shown = medians.length >= RULES.minDriversPerPayType;
      return {
        payType,
        driverCount: medians.length,
        shown,
        p25Cents: shown ? percentile(medians, 0.25) : null,
        medianCents: shown ? percentile(medians, 0.5) : null,
        p75Cents: shown ? percentile(medians, 0.75) : null,
      };
    })
    .filter((b) => b.driverCount > 0);
}

export type PeerComparison = {
  n: number;
  scope: { state: string | null; payType: string | null; equipment: string };
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
};

/**
 * "Drivers like you": same equipment and pay type in the carrier's state.
 * Widens to national, then to all pay types, until there are enough drivers to compare against.
 */
export function peerComparison(
  rows: (StatementRow & { carrierState: string | null })[],
  me: { driverId: string; equipment: string; payType: string | null; state: string | null },
): PeerComparison | null {
  const attempts: { state: string | null; payType: string | null }[] = [
    { state: me.state, payType: me.payType },
    { state: null, payType: me.payType },
    { state: null, payType: null },
  ];
  for (const scope of attempts) {
    const pool = rows.filter(
      (r) =>
        r.driverId !== me.driverId &&
        r.equipment === me.equipment &&
        (scope.state == null || r.carrierState === scope.state) &&
        (scope.payType == null || r.payType === scope.payType),
    );
    const medians = sortAsc([...driverMedians(pool).values()]);
    if (medians.length >= RULES.minPeersForComparison) {
      return {
        n: medians.length,
        scope: { ...scope, equipment: me.equipment },
        p10: percentile(medians, 0.1),
        p25: percentile(medians, 0.25),
        p50: percentile(medians, 0.5),
        p75: percentile(medians, 0.75),
        p90: percentile(medians, 0.9),
      };
    }
  }
  return null;
}

export function windowStart(today = new Date()): string {
  const d = new Date(today.getTime() - RULES.windowWeeks * 7 * 86_400_000);
  return d.toISOString().slice(0, 10);
}
