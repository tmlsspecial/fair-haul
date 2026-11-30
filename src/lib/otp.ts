import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import twilio from "twilio";
import { db, schema } from "@/db";
import { devMode, hasTwilio, requireConfigured } from "./env";
import { sendFailureMessage } from "./otp-errors";

/** Normalize a US phone number to E.164 (+1XXXXXXXXXX). Returns null if it isn't a valid US number. */
export function normalizeUsPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10 || /^[01]/.test(ten)) return null;
  return "+1" + ten;
}

function hashCode(phone: string, code: string) {
  return createHash("sha256").update(phone + ":" + code + ":" + (process.env.SESSION_SECRET ?? "")).digest("hex");
}

export type SendResult = { ok: true; devCode?: string } | { ok: false; error: string };

export async function sendCode(phone: string): Promise<SendResult> {
  if (hasTwilio) {
    try {
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      await client.verify.v2.services(process.env.TWILIO_VERIFY_SERVICE_SID!).verifications.create({ to: phone, channel: "sms" });
      return { ok: true };
    } catch (e) {
      console.error("Twilio send failed", e);
      return { ok: false, error: sendFailureMessage((e as { code?: unknown } | null)?.code) };
    }
  }
  requireConfigured("Twilio Verify", false);

  // Dev mode: store a hashed code, show it on screen.
  const recent = await db
    .select()
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), gt(schema.otpCodes.createdAt, new Date(Date.now() - 30_000))));
  if (recent.length) return { ok: false, error: "Please wait 30 seconds before asking for a new code." };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.insert(schema.otpCodes).values({
    phone,
    codeHash: hashCode(phone, code),
    expiresAt: new Date(Date.now() + 10 * 60_000),
  });
  console.log(`[dev] Fair Haul code for ${phone}: ${code}`);
  return { ok: true, devCode: devMode ? code : undefined };
}

export async function checkCode(phone: string, code: string): Promise<boolean> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return false;

  if (hasTwilio) {
    try {
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const res = await client.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID!)
        .verificationChecks.create({ to: phone, code: clean });
      return res.status === "approved";
    } catch (e) {
      console.error("Twilio check failed", e);
      return false;
    }
  }
  requireConfigured("Twilio Verify", false);

  const [row] = await db
    .select()
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), gt(schema.otpCodes.expiresAt, new Date())))
    .orderBy(desc(schema.otpCodes.createdAt))
    .limit(1);
  if (!row || row.attempts >= 5) return false;

  await db.update(schema.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(schema.otpCodes.id, row.id));
  const a = Buffer.from(row.codeHash, "hex");
  const b = Buffer.from(hashCode(phone, clean), "hex");
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (ok) await db.delete(schema.otpCodes).where(eq(schema.otpCodes.phone, phone));
  return ok;
}
