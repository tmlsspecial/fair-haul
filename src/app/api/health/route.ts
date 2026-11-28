import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Public status check. Reports only yes/no for each setting, never a value. */
export async function GET() {
  let database = "ok";
  let tables = false;
  try {
    const r = await db.execute(sql`select to_regclass('public.carriers') is not null as ok`);
    tables = Boolean((r.rows[0] as { ok?: boolean } | undefined)?.ok);
  } catch (e) {
    const err = e as { cause?: { code?: string; message?: string }; message?: string };
    database = `error: ${err.cause?.code ?? ""} ${err.cause?.message ?? err.message ?? "unknown"}`.slice(0, 200);
  }
  const set = (v: string | undefined) => Boolean(v && v.length > 0);
  return Response.json({
    database,
    tables,
    settings: {
      DATABASE_URL: set(process.env.DATABASE_URL),
      SESSION_SECRET_32_plus: (process.env.SESSION_SECRET ?? "").length >= 32,
      ADMIN_PASSWORD: set(process.env.ADMIN_PASSWORD),
      ANTHROPIC_API_KEY: set(process.env.ANTHROPIC_API_KEY),
      TWILIO: set(process.env.TWILIO_ACCOUNT_SID) && set(process.env.TWILIO_AUTH_TOKEN) && set(process.env.TWILIO_VERIFY_SERVICE_SID),
      FMCSA_WEBKEY: set(process.env.FMCSA_WEBKEY), // optional
      FMCSA_SOCRATA_APP_TOKEN: set(process.env.FMCSA_SOCRATA_APP_TOKEN), // optional
      FAIRHAUL_DEV_MODE: process.env.FAIRHAUL_DEV_MODE === "1",
    },
    version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  });
}
