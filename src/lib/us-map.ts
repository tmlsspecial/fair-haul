import { feature } from "topojson-client";
import { geoPath } from "d3-geo";
import type { Topology, GeometryCollection } from "topojson-specification";
import states from "us-atlas/states-albers-10m.json";

/** FIPS state code → postal code. */
const FIPS: Record<string, string> = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL",
  "13": "GA", "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME",
  "24": "MD", "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH",
  "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI",
  "45": "SC", "46": "SD", "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI",
  "56": "WY",
};

export type StateShape = { code: string; name: string; d: string };

let cache: StateShape[] | null = null;

/** SVG paths for all 50 states + DC, already projected (Albers USA with Alaska and Hawaii inset). viewBox 0 0 975 610. */
export function stateShapes(): StateShape[] {
  if (cache) return cache;
  const topo = states as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
  const fc = feature(topo, topo.objects.states);
  const path = geoPath().digits(1);
  cache = fc.features
    .map((f) => ({ code: FIPS[String(f.id)] ?? "", name: f.properties?.name ?? "", d: path(f) ?? "" }))
    .filter((s) => s.code && s.d);
  return cache;
}

export const MAP_VIEWBOX = "0 0 975 610";
