import { EQUIPMENT, US_STATES, equipmentText } from "./data";
import type { RankSort } from "./rankings";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Read and sanitize ranking filters from the URL. */
export function rankingParams(sp: SP) {
  const stateRaw = one(sp.state).toUpperCase();
  const state = stateRaw in US_STATES ? stateRaw : null;
  const equipmentRaw = one(sp.equipment);
  const equipment = equipmentRaw in EQUIPMENT ? equipmentRaw : "dry_van";
  const sortRaw = one(sp.sort);
  const sort: RankSort = (["overall", "take_home", "pay_accuracy", "home_time"] as const).includes(sortRaw as RankSort)
    ? (sortRaw as RankSort)
    : "overall";
  return { state, equipment, sort };
}

export function rankingTitle(state: string | null, equipment: string) {
  if (equipment === "other") return state ? `Top-paying carriers in ${US_STATES[state]} · other equipment` : "Top-paying carriers nationwide · other equipment";
  const eq = equipmentText(equipment);
  return state ? `Top-paying ${eq} carriers in ${US_STATES[state]}` : `Top-paying ${eq} carriers nationwide`;
}
