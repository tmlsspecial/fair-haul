// Runs before the server starts: checks required settings, then applies database migrations.
// Plain JS so it runs in production without dev tools.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

// Local development: read .env.local if it exists (Railway passes real environment variables instead).
try {
  process.loadEnvFile(".env.local");
} catch {}

const prod = process.env.NODE_ENV === "production" || Boolean(process.env.RAILWAY_ENVIRONMENT);
const problems = [];
const warnings = [];

if (!process.env.DATABASE_URL) problems.push("DATABASE_URL is not set. Link the Postgres database: Variables → New Variable → DATABASE_URL = ${{Postgres.DATABASE_URL}}");
if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
  problems.push("SESSION_SECRET is missing or shorter than 32 characters. Set it to a long random string.");
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) warnings.push("ADMIN_PASSWORD is not set (8+ characters). The /admin review queue will stay locked.");

const devMode = process.env.FAIRHAUL_DEV_MODE === "1";
if (!devMode) {
  if (!process.env.ANTHROPIC_API_KEY) warnings.push("ANTHROPIC_API_KEY is not set. CDL checks and statement reading will fail.");
  if (!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID))
    warnings.push("TWILIO_* variables are not set. Phone codes can't be sent, so drivers can't sign up.");
  if (!process.env.FMCSA_WEBKEY) warnings.push("FMCSA_WEBKEY is not set. New carriers can't be looked up by USDOT number.");
} else if (prod) {
  warnings.push("FAIRHAUL_DEV_MODE=1 on a live server. Phone codes are shown on screen and AI results are fake. Turn this off before real drivers use the site.");
}

for (const w of warnings) console.warn("⚠️  " + w);
if (problems.length) {
  for (const p of problems) console.error("❌ " + p);
  console.error("Fair Haul can't start until the problems above are fixed.");
  process.exit(1);
}

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "1" ? { rejectUnauthorized: false } : undefined,
});
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  console.log("✅ Database migrations applied.");
} catch (e) {
  console.error("❌ Couldn't set up the database:", e.cause?.message ?? e.message);
  console.error("Check that DATABASE_URL points at the Railway Postgres service.");
  process.exit(1);
} finally {
  await pool.end();
}
