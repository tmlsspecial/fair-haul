import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Public status check. Reports only yes/no for each setting, never a value. */
export async function GET() {
  let database = "ok";
  try {
    await db.execute(sql`select 1`);
  } catch (e) {
    const err = e as { cause?: { code?: string; message?: string }; message?: string };
    database = `error: ${err.cause?.code ?? ""} ${err.cause?.message ?? err.message ?? "unknown"}`.slice(0, 200);
  }
  const set = (v: string | undefined) => Boolean(v && v.length > 0);
  return Response.json({
    database,
    settings: {
      DATABASE_URL: set(process.env.DATABASE_URL),
      SESSION_SECRET_32_plus: (process.env.SESSION_SECRET ?? "").length >= 32,
      TWILIO: set(process.env.TWILIO_ACCOUNT_SID) && set(process.env.TWILIO_AUTH_TOKEN) && set(process.env.TWILIO_VERIFY_SERVICE_SID),
      FAIRHAUL_DEV_MODE: process.env.FAIRHAUL_DEV_MODE === "1",
    },
    version: process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
  });
}
