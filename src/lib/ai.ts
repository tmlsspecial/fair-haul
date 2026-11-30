import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { hasAi, requireConfigured } from "./env";
import { classLogNote, commercialClass, type CdlRead } from "./checks";

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"] as const;
export type AcceptedType = (typeof ACCEPTED_TYPES)[number];

function client() {
  return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}
const model = () => process.env.AI_MODEL || "claude-sonnet-5-5";

function fileBlock(bytes: Buffer, mime: AcceptedType): Anthropic.ContentBlockParam {
  const data = bytes.toString("base64");
  if (mime === "application/pdf") {
    return { type: "document", source: { type: "base64", media_type: "application/pdf", data } };
  }
  return { type: "image", source: { type: "base64", media_type: mime, data } };
}

function parseJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No JSON in AI response");
  return JSON.parse(text.slice(start, end + 1));
}

async function ask(bytes: Buffer, mime: AcceptedType, prompt: string): Promise<unknown> {
  const res = await client().messages.create({
    model: model(),
    max_tokens: 1500,
    messages: [{ role: "user", content: [fileBlock(bytes, mime), { type: "text", text: prompt }] }],
  });
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return parseJson(text);
}

// ---------- CDL: printed text only, never the face ----------

const CDL_PROMPT = `You are checking an uploaded image for a driver signup.
Read ONLY the printed text on the card. Do NOT look at, describe, measure, or compare the person's face or photo in any way.

Return only JSON with these keys:
{
  "is_commercial_drivers_license": boolean,   // front side of a US commercial driver's license (CDL)
  "full_name": string | null,                 // as printed, e.g. "JOHN ROBERT SMITH"
  "license_class": string | null,             // exactly as printed next to CLASS, e.g. "A", "B", "AM", "DA"
  "expiration_date": string | null,           // YYYY-MM-DD
  "issuing_state": string | null,             // 2-letter code
  "signs_of_digital_editing": boolean,        // mismatched fonts, pasted text, cloned areas
  "is_screenshot_or_screen_photo": boolean    // a screenshot, or a photo of a screen, instead of a photo of a physical card
}
Do not return the license number or any other field.`;

const CdlSchema = z.object({
  is_commercial_drivers_license: z.boolean(),
  full_name: z.string().nullable(),
  license_class: z.string().nullable(),
  expiration_date: z.string().nullable(),
  issuing_state: z.string().nullable(),
  signs_of_digital_editing: z.boolean().default(false),
  is_screenshot_or_screen_photo: z.boolean().default(false),
});

export async function readCdl(bytes: Buffer, mime: AcceptedType, devName?: string): Promise<CdlRead> {
  if (!hasAi) {
    requireConfigured("Anthropic API", false);
    return {
      isCdl: true,
      fullName: devName || "John Robert Smith",
      licenseClass: "A",
      expires: "2029-06-30",
      state: "IL",
      looksEdited: false,
      isScreenshot: false,
    };
  }
  const r = CdlSchema.parse(await ask(bytes, mime, CDL_PROMPT));
  // States print the class differently ("A", "AM", Kentucky's "DA"), so the card's own text is read first and the
  // commercial class is worked out from it here.
  const licenseClass = commercialClass(r.license_class);
  // A commercial card we turn away over its class is worth one line in the log, so a way of printing the class that we
  // do not know yet shows up. The line holds a few letters of the class text and the state: no name, no number.
  if (r.is_commercial_drivers_license && licenseClass !== "A" && licenseClass !== "B")
    console.warn("CDL class not accepted", { printed: classLogNote(r.license_class), state: r.issuing_state?.trim().toUpperCase().slice(0, 2) || null });
  return {
    isCdl: r.is_commercial_drivers_license,
    fullName: r.full_name?.trim() || null,
    licenseClass,
    expires: isoDate(r.expiration_date),
    state: r.issuing_state?.trim().toUpperCase().slice(0, 2) || null,
    looksEdited: r.signs_of_digital_editing,
    isScreenshot: r.is_screenshot_or_screen_photo,
  };
}

// ---------- Settlement statements ----------

const SETTLEMENT_PROMPT = `This is a truck driver's settlement statement (pay statement) from a trucking company.
Read it and return only JSON with these keys. Money as plain numbers in US dollars (no $ or commas). Use null when not shown.
{
  "is_settlement_statement": boolean,
  "carrier_name": string | null,          // the trucking company that paid the driver
  "carrier_dot_number": string | null,    // USDOT number if printed
  "carrier_mc_number": string | null,
  "driver_name": string | null,           // the driver being paid, as printed
  "pay_period_start": string | null,      // YYYY-MM-DD
  "pay_period_end": string | null,        // YYYY-MM-DD (or the settlement/check date if no period is shown)
  "pay_type": "cpm" | "percent" | "owner_op" | "hourly" | "other" | null,
     // cpm = paid cents per mile; percent = paid a % of the load; owner_op = owner-operator/lease settlement with truck expenses
  "miles": number | null,                 // total paid miles
  "rate_per_mile": number | null,         // dollars per mile, e.g. 0.70
  "mileage_pay": number | null,           // the line pay for miles
  "gross_pay": number | null,             // total earnings before deductions
  "total_deductions": number | null,      // total of all deductions (fuel, advances, escrow, insurance, taxes, etc.) as a positive number
  "net_pay": number | null,               // the amount actually paid to the driver
  "equipment": "dry_van" | "reefer" | "flatbed" | "box_truck" | "car_hauler" | "other" | null, // only if the statement says so
  "signs_of_digital_editing": boolean     // mismatched fonts, pasted or altered numbers
}`;

const SettlementSchema = z.object({
  is_settlement_statement: z.boolean(),
  carrier_name: z.string().nullable(),
  carrier_dot_number: z.union([z.string(), z.number()]).nullable(),
  carrier_mc_number: z.union([z.string(), z.number()]).nullable(),
  driver_name: z.string().nullable(),
  pay_period_start: z.string().nullable(),
  pay_period_end: z.string().nullable(),
  pay_type: z.enum(["cpm", "percent", "owner_op", "hourly", "other"]).nullable(),
  miles: z.number().nullable(),
  rate_per_mile: z.number().nullable(),
  mileage_pay: z.number().nullable(),
  gross_pay: z.number().nullable(),
  total_deductions: z.number().nullable(),
  net_pay: z.number().nullable(),
  equipment: z.enum(["dry_van", "reefer", "flatbed", "box_truck", "car_hauler", "other"]).nullable(),
  signs_of_digital_editing: z.boolean().default(false),
});

export type SettlementRead = {
  isSettlement: boolean;
  carrierName: string | null;
  dot: string | null;
  mc: string | null;
  driverName: string | null;
  payPeriodStart: string | null;
  payPeriodEnd: string | null;
  payType: string | null;
  miles: number | null;
  ratePerMile: number | null;
  mileagePayCents: number | null;
  grossCents: number | null;
  deductionsCents: number | null;
  netCents: number | null;
  equipment: string | null;
  looksEdited: boolean;
};

const cents = (n: number | null) => (n == null ? null : Math.round(n * 100));
const digits = (v: string | number | null) => (v == null ? null : String(v).replace(/\D/g, "") || null);

export async function readSettlement(bytes: Buffer, mime: AcceptedType, dev?: { driverName: string; seed: number }): Promise<SettlementRead> {
  if (!hasAi) {
    requireConfigured("Anthropic API", false);
    // Sample output so the flow can be clicked through locally.
    const miles = 2200 + (dev?.seed ?? 0) % 600;
    const rate = 0.68;
    const gross = Math.round(miles * rate * 100);
    const end = new Date(Date.now() - 5 * 86_400_000);
    const start = new Date(end.getTime() - 6 * 86_400_000);
    return {
      isSettlement: true,
      carrierName: "GHI FREIGHT LLC",
      dot: "900000001",
      mc: null,
      driverName: dev?.driverName ?? "John Smith",
      payPeriodStart: start.toISOString().slice(0, 10),
      payPeriodEnd: end.toISOString().slice(0, 10),
      payType: "cpm",
      miles,
      ratePerMile: rate,
      mileagePayCents: gross,
      grossCents: gross,
      deductionsCents: 4500,
      netCents: gross - 4500,
      equipment: null,
      looksEdited: false,
    };
  }
  const r = SettlementSchema.parse(await ask(bytes, mime, SETTLEMENT_PROMPT));
  return {
    isSettlement: r.is_settlement_statement,
    carrierName: r.carrier_name?.trim() || null,
    dot: digits(r.carrier_dot_number),
    mc: digits(r.carrier_mc_number),
    driverName: r.driver_name?.trim() || null,
    payPeriodStart: isoDate(r.pay_period_start),
    payPeriodEnd: isoDate(r.pay_period_end),
    payType: r.pay_type,
    miles: r.miles == null ? null : Math.round(r.miles),
    ratePerMile: r.rate_per_mile,
    mileagePayCents: cents(r.mileage_pay),
    grossCents: cents(r.gross_pay),
    deductionsCents: cents(r.total_deductions == null ? null : Math.abs(r.total_deductions)),
    netCents: cents(r.net_pay),
    equipment: r.equipment,
    looksEdited: r.signs_of_digital_editing,
  };
}

function isoDate(v: string | null): string | null {
  if (!v) return null;
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`);
  return isNaN(d.getTime()) ? null : `${m[1]}-${m[2]}-${m[3]}`;
}

/** Check the real file type from its first bytes, not the name or browser-claimed type. */
export function sniffType(bytes: Buffer): AcceptedType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (bytes.subarray(0, 4).toString("ascii") === "GIF8") return "image/gif";
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}
