/**
 * Finding a carrier by what a driver knows: its name, its MC number or its USDOT number.
 * Everything in this file is pure (no database, no network), so the browser and the server can both use it.
 * The lookups themselves are in fmcsa.ts.
 */

/** One carrier in a list of matches: enough for a driver to recognise the company that paid them. */
export type CarrierHit = {
  dot: string;
  name: string;
  dba: string | null;
  city: string | null;
  state: string | null;
  /** FMCSA record status. null = not known (a carrier saved while FMCSA could not be reached). */
  active: boolean | null;
  trucks: number | null;
  /** Docket numbers the way they are written on paperwork: "MC 1285010". */
  dockets: string[];
};

export type DocketPrefix = "MC" | "MX" | "FF";
const PREFIXES: readonly string[] = ["MC", "MX", "FF"];

export type CarrierQuery =
  | { kind: "none" } // nothing we can search for
  | { kind: "dot"; number: string }
  | { kind: "docket"; prefix: DocketPrefix; number: string }
  | { kind: "number"; number: string } // a bare number: it could be a USDOT number or a docket number
  | { kind: "name"; words: string[] };

const NONE: CarrierQuery = { kind: "none" };

/** Words that say nothing about which company it is. Drivers add or leave them out at random. */
const ENDINGS = new Set(["INC", "INCORPORATED", "LLC", "LLP", "LP", "CORP", "CORPORATION", "CO", "COMPANY", "LTD", "LIMITED", "THE", "AND", "OF"]);
const MAX_WORDS = 5;

/** A number the way FMCSA files it: digits only, no leading zeros, nine digits at most. */
function fileNumber(text: string): string | null {
  const digits = text.replace(/\D/g, "").replace(/^0+/, "");
  return digits && digits.length <= 9 ? digits : null;
}

/** Work out what a driver typed: "MC 1285010", "usdot 3687357", "3687357" or "Pagnali Trans". */
export function parseCarrierQuery(raw: string): CarrierQuery {
  const text = raw.toUpperCase().slice(0, 80).trim();

  // A number on its own, however it is punctuated: "3,687,357", "#3687357".
  if (/^[\d\s,.#-]+$/.test(text)) {
    const number = fileNumber(text);
    return number ? { kind: "number", number } : NONE;
  }

  // A number with its label: "USDOT 3687357", "MC-1285010". The label must be followed by nothing but the number,
  // so "MC Trucking" and "Dot Foods" stay names.
  const labelled = /^(U\.?\s?S\.?\s?DOT|DOT|MC|MX|FF)[\s#:.-]*([\d\s,-]+)\.?$/.exec(text);
  if (labelled) {
    const number = fileNumber(labelled[2]);
    if (!number) return NONE;
    const label = labelled[1].replace(/[^A-Z]/g, "");
    return label.endsWith("DOT") ? { kind: "dot", number } : { kind: "docket", prefix: label as DocketPrefix, number };
  }
  // A label with no number yet ("MC", "USDOT") is not a name to search for.
  if (/^(USDOT|DOT|MC|MX|FF)$/.test(text.replace(/[^A-Z]/g, "")) && !/\d/.test(text)) return NONE;

  // A name. Only letters, digits and apostrophes inside a word survive: nothing typed can act on the search itself.
  const words = text
    .replace(/[^A-Z0-9']+/g, " ")
    .split(" ")
    .map((w) => w.replace(/'+/g, "'").replace(/^'|'$/g, ""))
    .filter((w) => w.length > 1 && !ENDINGS.has(w))
    .slice(0, MAX_WORDS);
  return words.length ? { kind: "name", words } : NONE;
}

const quoted = (text: string) => `'${text.replace(/'/g, "''")}'`;
const SLOTS = [1, 2, 3] as const; // FMCSA keeps up to three docket numbers per carrier

/**
 * The filter for the FMCSA Company Census File (a SoQL "where" clause).
 * Field names and formats were checked against the live file on Nov 29, 2026: names are in capitals,
 * docket numbers are digits with the prefix in its own column.
 */
export function censusWhere(q: CarrierQuery): string | null {
  // Checked again here, so a query built somewhere else cannot put anything but digits and plain words in the clause.
  const number = "number" in q && /^\d{1,9}$/.test(q.number) ? q.number : null;
  switch (q.kind) {
    case "dot":
      return number && `dot_number=${number}`;
    case "docket":
      return number && PREFIXES.includes(q.prefix) ? SLOTS.map((i) => `(docket${i}prefix='${q.prefix}' AND docket${i}='${number}')`).join(" OR ") : null;
    case "number":
      // The two kinds of number overlap: MC 1285010 and USDOT 1285010 are different companies. Ask for both.
      return number && [`dot_number=${number}`, ...SLOTS.map((i) => `docket${i}='${number}'`)].join(" OR ");
    case "name": {
      const words = q.words.filter((w) => /^[A-Z0-9']+$/.test(w)).slice(0, MAX_WORDS);
      if (!words.length) return null;
      return words
        .map((w) => {
          const pattern = quoted(`%${w}%`);
          return `(legal_name like ${pattern} OR dba_name like ${pattern})`;
        })
        .join(" AND ");
    }
    default:
      return null;
  }
}

/**
 * A second try for a name that found nothing: without its one- and two-letter words.
 * FMCSA files "J B HUNT TRANSPORT INC" and "C R ENGLAND INC", so "JB" and "CR" match nothing on their own.
 */
export function dropShortWords(q: CarrierQuery): CarrierQuery | null {
  if (q.kind !== "name") return null;
  const words = q.words.filter((w) => w.length > 2);
  return words.length && words.length < q.words.length ? { kind: "name", words } : null;
}

/** The columns we ask the census file for. */
export const CENSUS_FIELDS =
  "dot_number,legal_name,dba_name,phy_city,phy_state,status_code,power_units,carrier_operation,docket1prefix,docket1,docket2prefix,docket2,docket3prefix,docket3";

export type CensusRow = {
  dot_number?: string | number;
  legal_name?: string;
  dba_name?: string;
  phy_city?: string;
  phy_state?: string;
  status_code?: string; // "A" active, "I" inactive, "P" pending
  power_units?: string | number;
  carrier_operation?: string; // "A" interstate, "B" intrastate hazmat, "C" intrastate non-hazmat
  docket1prefix?: string;
  docket1?: string;
  docket2prefix?: string;
  docket2?: string;
  docket3prefix?: string;
  docket3?: string;
};

/** What carriers write in the DBA box when they have no DBA name. */
const FILLER_DBA = new Set(["NONE", "NA", "N/A", "N A", "NO", "SAME", "OWNER", "NOT APPLICABLE", "-"]);

export function censusInt(v: string | number | undefined | null): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "number" ? v : parseInt(String(v).replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

/** Docket numbers on a census row, written "MC 1285010". Only the prefixes FMCSA uses are kept. */
export function censusDockets(row: CensusRow): string[] {
  const out: string[] = [];
  for (const i of SLOTS) {
    const prefix = row[`docket${i}prefix`]?.trim().toUpperCase();
    const number = String(row[`docket${i}`] ?? "").replace(/\D/g, "").replace(/^0+/, "");
    if (prefix && PREFIXES.includes(prefix) && number) out.push(`${prefix} ${number}`);
  }
  return out;
}

export function hitFromCensus(row: CensusRow): CarrierHit | null {
  const dot = String(row.dot_number ?? "").replace(/\D/g, "");
  const name = row.legal_name?.trim();
  if (!dot || !name) return null;
  const dba = row.dba_name?.trim() ?? "";
  const status = row.status_code?.trim().toUpperCase();
  return {
    dot,
    name,
    dba: dba && !FILLER_DBA.has(dba.toUpperCase()) && dba.toUpperCase() !== name.toUpperCase() ? dba : null,
    city: row.phy_city?.trim() || null,
    state: row.phy_state?.trim().toUpperCase() || null,
    active: status ? status === "A" : null,
    trucks: censusInt(row.power_units),
    dockets: censusDockets(row),
  };
}

const standing = (h: CarrierHit) => (h.active === true ? 0 : h.active === null ? 1 : 2);

/** Active carriers first, then the biggest fleets (a driver is likelier to work for one), unknown fleet sizes last. */
export function sortHits(hits: CarrierHit[]): CarrierHit[] {
  return hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => standing(a.h) - standing(b.h) || (b.h.trucks ?? -1) - (a.h.trucks ?? -1) || a.i - b.i)
    .map((x) => x.h);
}

/** "ORLAND PARK" → "Orland Park", "ST. LOUIS" → "St. Louis", "O'FALLON" → "O'Fallon". */
const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, lead: string, ch: string) => lead + ch.toUpperCase());

/** The line under a carrier's name in a list: where it is, both of its numbers, and how big it is. */
export function hitDetail(h: CarrierHit): string {
  const place = [h.city ? titleCase(h.city) : null, h.state].filter(Boolean).join(", ");
  const trucks = h.trucks && h.trucks > 0 ? `${h.trucks.toLocaleString("en-US")} ${h.trucks === 1 ? "truck" : "trucks"}` : null;
  return [place || null, `USDOT ${h.dot}`, ...h.dockets, trucks].filter(Boolean).join(" · ");
}

/**
 * At most `max` tries per key in each window. Old keys are forgotten once `maxKeys` are held:
 * losing a few counts is fine, and the table cannot grow without limit.
 */
export function makeKeyedLimiter(max: number, windowMs: number, maxKeys = 5000): (key: string, now?: number) => boolean {
  const seen = new Map<string, { start: number; used: number }>();
  return (key, now = Date.now()) => {
    let slot = seen.get(key);
    if (!slot || now - slot.start >= windowMs) {
      if (!slot && seen.size >= maxKeys) seen.clear();
      slot = { start: now, used: 0 };
      seen.set(key, slot);
    }
    return ++slot.used <= max;
  };
}
