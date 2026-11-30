"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gte, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession, ipHash } from "@/lib/session";
import { checkCode, normalizeUsPhone, sendCode } from "@/lib/otp";
import { readCdl, sniffType } from "@/lib/ai";
import { checkCdl } from "@/lib/checks";
import { nameKey } from "@/lib/names";
import { devMode } from "@/lib/env";
import { EQUIPMENT } from "@/lib/data";
import { forCounting, touchFrom } from "@/lib/visit-source";
import { isBot } from "@/lib/visit-rules";
import { countCodeRequest } from "@/lib/visits";
import { cleanInviteCode, inviteFromVisit } from "@/lib/stars";
import { inviterFor, joinProgram } from "@/lib/star-program";

export type FormState = { error?: string | null; info?: string | null };

const MAX_BYTES = 10 * 1024 * 1024;

export async function startPhone(_: FormState, form: FormData): Promise<FormState> {
  const phone = normalizeUsPhone(String(form.get("phone") ?? ""));
  if (!phone) return { error: "Enter a 10-digit US mobile number." };

  // An invite code is optional. If one was typed it has to be a real one, so a typo doesn't cost the inviter their star.
  const typedInvite = String(form.get("invite") ?? "").trim();
  if (typedInvite && !(await inviterFor(typedInvite))) return { error: "We couldn't find that invite code. Check it, or leave it empty." };

  const res = await sendCode(phone);
  if (!res.ok) return { error: res.error };

  const session = await getSession();
  session.pendingInvite = cleanInviteCode(typedInvite) ?? undefined;

  // A number we have not seen before is a new sign-up reaching this step, so it is counted. Log-ins are not,
  // and neither are bots or the owner's own tests (the same rules as visit counting).
  try {
    const [known] = await db.select({ id: schema.drivers.id }).from(schema.drivers).where(eq(schema.drivers.phone, phone)).limit(1);
    if (!known && !session.admin && !isBot((await headers()).get("user-agent"))) await countCodeRequest(forCounting(touchFrom((name) => form.get(name))));
  } catch (e) {
    console.error("Sign-up count failed", e);
  }

  session.pendingPhone = phone;
  session.devCode = res.devCode;
  await session.save();
  redirect("/signup/code");
}

export async function resendCode(): Promise<FormState> {
  const session = await getSession();
  if (!session.pendingPhone) redirect("/signup");
  const res = await sendCode(session.pendingPhone);
  if (!res.ok) return { error: res.error };
  session.devCode = res.devCode;
  await session.save();
  return { info: "New code sent." };
}

export async function verifyPhone(_: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  const phone = session.pendingPhone;
  if (!phone) redirect("/signup");

  const code = String(form.get("code") ?? "");
  if (!(await checkCode(phone, code))) return { error: "That code didn't work. Check it and try again." };

  // One account per phone: log in if it exists, otherwise create it.
  let [driver] = await db.select().from(schema.drivers).where(eq(schema.drivers.phone, phone)).limit(1);
  if (!driver) {
    // How this driver arrived (for example "instagram"), when the browser sent it. Labels only.
    const touch = typeof form.get("src") === "string" ? touchFrom((name) => form.get(name)) : null;
    // Who invited them, if anyone: a code they typed, else the invite link they arrived by, else one opened earlier.
    const invite = session.pendingInvite ?? inviteFromVisit(touch?.source, touch?.campaign) ?? String(form.get("inv") ?? "");
    const labels = touch ? forCounting(touch) : null; // the inviter's code is kept as invitedBy, not as a campaign label
    [driver] = await db
      .insert(schema.drivers)
      .values({
        phone,
        invitedBy: await inviterFor(invite).catch(() => null),
        signupIpHash: await ipHash(),
        source: labels?.source ?? null,
        campaign: labels?.campaign || null,
        landing: labels?.landing ?? null,
      })
      .returning();
  }

  session.driverId = driver.id;
  session.pendingPhone = undefined;
  session.devCode = undefined;
  session.pendingInvite = undefined;
  await session.save();

  if (driver.status === "rejected") redirect("/signup/rejected");
  redirect(driver.status === "pending_cdl" ? "/signup/cdl" : !driver.equipment ? "/signup/equipment" : "/upload");
}

export async function submitCdl(_: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session.driverId) redirect("/signup");

  if (form.get("consent") !== "on") return { error: "Please agree to the Terms and Privacy Policy to continue." };

  const file = form.get("cdl");
  if (!(file instanceof File) || file.size === 0) return { error: "Take a photo of the front of your CDL." };
  if (file.size > MAX_BYTES) return { error: "That photo is too large. Try again (10 MB max)." };

  // The photo lives only in memory for this request. It is never written to disk or the database.
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniffType(bytes);
  if (!type || type === "application/pdf") return { error: "Upload a photo (JPG or PNG) of the front of your CDL." };

  let read;
  try {
    read = await readCdl(bytes, type, devMode ? String(form.get("devName") ?? "") || undefined : undefined);
  } catch (e) {
    console.error("CDL read failed", e);
    return { error: "We couldn't read that photo. Try again in good light with no glare." };
  }

  const result = checkCdl(read);
  if (result.rejectReason) return { error: result.rejectReason };

  const flags = [...result.flags];
  const key = nameKey(read.fullName!);
  const ip = await ipHash();

  // Same name + same issuing state already on another account: possible second account.
  const [dupe] = await db
    .select({ id: schema.drivers.id })
    .from(schema.drivers)
    .where(
      and(
        eq(schema.drivers.nameKey, key),
        eq(schema.drivers.cdlState, read.state ?? ""),
        ne(schema.drivers.id, session.driverId),
        eq(schema.drivers.isDemo, false),
      ),
    )
    .limit(1);
  if (dupe) flags.push("possible_second_account");

  // Many signups from one network in a day.
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.drivers)
    .where(and(eq(schema.drivers.signupIpHash, ip), gte(schema.drivers.createdAt, new Date(Date.now() - 86_400_000))));
  if (n >= 5) flags.push("phone_reused_ip");

  await db
    .update(schema.drivers)
    .set({
      legalName: read.fullName,
      nameKey: key,
      cdlClass: read.licenseClass,
      cdlState: read.state,
      cdlExpires: read.expires,
      status: flags.length ? "flagged" : "verified",
      flagReasons: flags,
      verifiedAt: flags.length ? null : new Date(),
    })
    .where(eq(schema.drivers.id, session.driverId));

  // A verified driver takes the next founding spot (and their invite code) while there are spots, whether or not the star switch is on.
  if (!flags.length) await joinProgram(session.driverId).catch((e) => console.error("Star program join failed", e));

  redirect("/signup/equipment");
}

export async function setEquipment(_: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session.driverId) redirect("/signup");
  const value = String(form.get("equipment") ?? "");
  if (!(value in EQUIPMENT)) return { error: "Pick what you run." };
  await db.update(schema.drivers).set({ equipment: value }).where(eq(schema.drivers.id, session.driverId));
  redirect(form.get("next") === "upload" ? "/upload" : "/signup/done");
}

export async function logout() {
  const session = await getSession();
  session.destroy();
  redirect("/");
}
