import { namesMatch } from "./names";

/** Numbers read from a settlement (all money in cents). */
export type StatementNumbers = {
  nameOnStatement: string | null;
  payPeriodStart: string | null; // YYYY-MM-DD
  payPeriodEnd: string | null;
  payType: string | null;
  miles: number | null;
  ratePerMile: number | null; // dollars
  grossCents: number | null;
  deductionsCents: number | null;
  netCents: number | null;
  mileagePayCents?: number | null; // line pay for miles, if shown
};

export type CheckContext = {
  driverLegalName: string;
  carrierFound: boolean;
  carrierAuthorityActive: boolean | null;
  duplicateFile: boolean;
  sameWeekAlreadyUploaded: boolean;
  documentLooksEdited: boolean;
  driverEdited: boolean;
  today?: Date;
};

export type CheckResult = {
  /** Blocks the upload outright (shown to the driver). */
  rejectReason: string | null;
  /** Sends the statement to the owner's review queue instead of counting right away. */
  flags: string[];
};

const MONEY_TOLERANCE_CENTS = 200; // $2 for rounding on statements

export const FLAG_LABELS: Record<string, string> = {
  name_mismatch: "Name on statement doesn't match CDL",
  math_net: "Gross minus deductions doesn't equal net",
  math_miles: "Miles × rate doesn't match mileage pay",
  missing_numbers: "Couldn't read net pay or pay week",
  carrier_unknown: "Carrier not found on FMCSA",
  carrier_unverified: "Carrier not yet confirmed with FMCSA (lookup unavailable)",
  authority_inactive: "Carrier authority not active",
  doc_edited: "Document shows signs of editing",
  driver_edited: "Driver changed the numbers we read",
  future_date: "Pay week is in the future",
  too_old: "Pay week is more than 6 months old",
  implausible_pay: "Weekly pay outside a believable range",
};

export function runStatementChecks(n: StatementNumbers, ctx: CheckContext): CheckResult {
  if (ctx.duplicateFile) {
    return { rejectReason: "This statement has already been uploaded.", flags: [] };
  }
  if (ctx.sameWeekAlreadyUploaded) {
    return { rejectReason: "You already uploaded a statement from this carrier for this pay week.", flags: [] };
  }

  const flags: string[] = [];

  if (!n.nameOnStatement || !namesMatch(ctx.driverLegalName, n.nameOnStatement)) {
    flags.push("name_mismatch");
  }

  if (n.netCents == null || !n.payPeriodEnd) flags.push("missing_numbers");

  if (n.grossCents != null && n.deductionsCents != null && n.netCents != null) {
    if (Math.abs(n.grossCents - n.deductionsCents - n.netCents) > MONEY_TOLERANCE_CENTS) flags.push("math_net");
  }

  if (n.miles != null && n.ratePerMile != null && n.mileagePayCents != null && n.mileagePayCents > 0) {
    const expected = Math.round(n.miles * n.ratePerMile * 100);
    if (Math.abs(expected - n.mileagePayCents) > Math.max(MONEY_TOLERANCE_CENTS, n.mileagePayCents * 0.02)) {
      flags.push("math_miles");
    }
  }

  if (n.netCents != null && (n.netCents < 0 || n.netCents > 1_500_000)) flags.push("implausible_pay");

  if (n.payPeriodEnd) {
    const today = ctx.today ?? new Date();
    const end = new Date(n.payPeriodEnd + "T00:00:00Z");
    const days = (today.getTime() - end.getTime()) / 86_400_000;
    if (days < -3) flags.push("future_date");
    else if (days > 183) flags.push("too_old");
  }

  if (!ctx.carrierFound) flags.push("carrier_unknown");
  else if (ctx.carrierAuthorityActive === false) flags.push("authority_inactive");

  if (ctx.documentLooksEdited) flags.push("doc_edited");
  if (ctx.driverEdited) flags.push("driver_edited");

  return { rejectReason: null, flags };
}

/** CDL checks: text only. No face is ever analyzed. */
export type CdlRead = {
  isCdl: boolean;
  fullName: string | null;
  licenseClass: string | null;
  expires: string | null; // YYYY-MM-DD
  state: string | null;
  looksEdited: boolean;
  isScreenshot: boolean;
};

// Words that can sit beside the class on a card. Longer forms come first, so "CLASSIFICATION" is not cut down to "IFICATION".
const BESIDE_THE_CLASS = /CLASSIFICATION|CLASSES|CLASS|CDL|COMMERCIAL|DRIVER'?S?|LICEN[SC]E|CHAUFFEUR|OPERATOR|TYPE|GROUP|AND/g;
// Letters US states use for a license class: A, B and C (commercial), D, E, F and O (ordinary), M (motorcycle), V (vessel).
const CLASS_LETTERS = /^[ABCDEFMOV]{1,5}$/;

/**
 * The commercial class a license grants, from the class as the state prints it.
 * States do not print it the same way: Kentucky shows "DA" (ordinary class D plus commercial class A), Wisconsin lists
 * every class held ("ABCD"), many states add M for motorcycle ("AM"), and some cards read "Class A" or "CDL-A".
 */
export function commercialClass(printed: string | null | undefined): "A" | "B" | "C" | null {
  if (!printed) return null;
  const text = printed.toUpperCase();
  if (/\bNON/.test(text)) return null; // "Non-commercial A", "Non-CDL C", "None"
  const letters = text.replace(BESIDE_THE_CLASS, " ").replace(/[^A-Z]/g, "");
  // What is left has to be class letters and nothing else. "N/A", a word, or a letter no state uses means we do not
  // know what the card says, and we do not guess.
  if (!CLASS_LETTERS.test(letters)) return null;
  return letters.includes("A") ? "A" : letters.includes("B") ? "B" : letters.includes("C") ? "C" : null;
}

/** The class text as it may go in a server log: a few letters only, so the log can never hold a number, a name or an address. */
export function classLogNote(printed: string | null | undefined): string {
  return (printed ?? "").replace(/[^A-Za-z ]/g, "").replace(/\s+/g, " ").trim().slice(0, 8).trim() || "(blank)";
}

export function checkCdl(c: CdlRead, today = new Date()): { rejectReason: string | null; flags: string[] } {
  if (!c.isCdl) return { rejectReason: "That doesn't look like the front of a commercial driver's license.", flags: [] };
  if (!c.fullName) return { rejectReason: "We couldn't read the name. Try again with less glare.", flags: [] };
  const cls = commercialClass(c.licenseClass);
  if (cls === "C") return { rejectReason: "FAIR HAUL is for Class A and Class B CDL holders right now.", flags: [] };
  // No class A, B or C found: an ordinary license, or a class printed in a way we have not seen. We only know that we
  // did not find it, so that is what the driver is told.
  if (!cls)
    return {
      rejectReason: "We couldn't read a Class A or Class B on that license. If you hold one, try again with the whole card in the photo and no glare.",
      flags: [],
    };
  if (c.expires && new Date(c.expires + "T00:00:00Z") < today)
    return { rejectReason: "This CDL looks expired.", flags: [] };

  const flags: string[] = [];
  if (!c.expires) flags.push("cdl_no_expiration");
  if (!c.state) flags.push("cdl_no_state");
  if (c.looksEdited) flags.push("cdl_edited");
  if (c.isScreenshot) flags.push("cdl_screenshot");
  return { rejectReason: null, flags };
}

export const CDL_FLAG_LABELS: Record<string, string> = {
  cdl_no_expiration: "Couldn't read CDL expiration",
  cdl_no_state: "Couldn't read issuing state",
  cdl_edited: "CDL image shows signs of editing",
  cdl_screenshot: "CDL looks like a screenshot, not a photo",
  phone_reused_ip: "Many signups from the same network",
};

/**
 * What the owner clicked in the review queue. Anything else (a missing or mangled value) is no decision at all,
 * so nothing is changed: a rejection has to be asked for, it is never the fallback.
 */
export function reviewDecision(raw: unknown): "approve" | "reject" | null {
  return raw === "approve" || raw === "reject" ? raw : null;
}
