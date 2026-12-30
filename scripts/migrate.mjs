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
if (process.env.FAIRHAUL_DEV_MODE === "1" && prod) warnings.push("FAIRHAUL_DEV_MODE=1 on a live server. Turn it off.");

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
