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

// Connection checks for the outside services. They never print a key, only whether it works.
// A failure here is a warning, not a crash, so the site still comes up.
const timeout = () => AbortSignal.timeout(8000);

if (process.env.ANTHROPIC_API_KEY) {
  const model = process.env.AI_MODEL || "claude-sonnet-5-5";
  try {
    const headers = { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" };
    const res = await fetch(`https://api.anthropic.com/v1/models/${encodeURIComponent(model)}`, { headers, signal: timeout() });
    if (res.ok) console.log(`✅ Anthropic API key works. Model "${model}" is available.`);
    else if (res.status === 401 || res.status === 403) console.error("❌ Anthropic rejected the API key. Create a new key (starts with sk-ant-api03-) and update ANTHROPIC_API_KEY.");
    else if (res.status === 404) {
      const list = await fetch("https://api.anthropic.com/v1/models?limit=20", { headers, signal: timeout() }).then((r) => (r.ok ? r.json() : null));
      const ids = list?.data?.map((m) => m.id).join(", ") ?? "unknown";
      console.error(`❌ Anthropic API key works, but model "${model}" wasn't found. Set AI_MODEL to one of: ${ids}`);
    } else console.warn(`⚠️  Anthropic check returned HTTP ${res.status}.`);
  } catch (e) {
    console.warn("⚠️  Couldn't reach Anthropic to check the key:", e.message);
  }
}

if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_VERIFY_SERVICE_SID) {
  try {
    const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
    const res = await fetch(`https://verify.twilio.com/v2/Services/${process.env.TWILIO_VERIFY_SERVICE_SID}`, {
      headers: { Authorization: `Basic ${auth}` },
      signal: timeout(),
    });
    if (res.ok) console.log("✅ Twilio Verify is connected.");
    else if (res.status === 401) console.error("❌ Twilio rejected the Account SID / Auth Token.");
    else if (res.status === 404) console.error("❌ Twilio login works, but the Verify Service SID wasn't found. Check TWILIO_VERIFY_SERVICE_SID (starts with VA).");
    else console.warn(`⚠️  Twilio check returned HTTP ${res.status}.`);
  } catch (e) {
    console.warn("⚠️  Couldn't reach Twilio to check the keys:", e.message);
  }
}

try {
  // The carrier check uses the public DOT open-data portal (no key). Look up a real, long-standing carrier.
  const res = await fetch("https://data.transportation.gov/resource/az4n-8mr2.json?dot_number=2800&$select=legal_name&$limit=1", { signal: timeout() });
  if (res.ok) console.log("✅ FMCSA open-data lookup works.");
  else console.warn(`⚠️  FMCSA open-data check returned HTTP ${res.status}. Carrier lookups may fail until it recovers.`);
} catch (e) {
  console.warn("⚠️  Couldn't reach data.transportation.gov:", e.message);
}

// Drivers also find their carrier by name or MC number. Those searches read the same file, and a name search has
// to look through every row, so each check prints how long it took.
async function censusSearchCheck(label, where, order) {
  const started = Date.now();
  try {
    const params = new URLSearchParams({ $select: "dot_number,legal_name", $where: where, $limit: "5" });
    if (order) params.set("$order", order);
    const res = await fetch(`https://data.transportation.gov/resource/az4n-8mr2.json?${params}`, { signal: timeout() });
    const ms = Date.now() - started;
    if (!res.ok) return console.warn(`⚠️  FMCSA ${label} returned HTTP ${res.status} after ${ms} ms.`);
    const rows = await res.json();
    console.log(`✅ FMCSA ${label} works (${rows.length} found in ${ms} ms${rows[0]?.legal_name ? `, first: ${rows[0].legal_name}` : ""}).`);
  } catch (e) {
    console.warn(`⚠️  FMCSA ${label} failed after ${Date.now() - started} ms:`, e.message);
  }
}
const BIGGEST_FIRST = "status_code ASC, power_units::number DESC";
const nameHas = (word) => `(legal_name like '%${word}%' OR dba_name like '%${word}%')`;
const docketIs = (prefix, n) => [1, 2, 3].map((i) => `(docket${i}prefix='${prefix}' AND docket${i}='${n}')`).join(" OR ");
await censusSearchCheck("search by MC number", docketIs("MC", "138328"));
await censusSearchCheck("search by name", `${nameHas("WERNER")} AND ${nameHas("ENTERPRISES")}`, BIGGEST_FIRST);
// TEMPORARY timing probes (to be removed): the slow cases, to size the timeout.
await censusSearchCheck("probe: one rare word", nameHas("PAGNALI"), BIGGEST_FIRST);
await censusSearchCheck("probe: one very common word, biggest first", nameHas("TRUCKING"), BIGGEST_FIRST);
await censusSearchCheck("probe: one very common word, no order", nameHas("TRUCKING"));
await censusSearchCheck("probe: bare number as USDOT or docket", "dot_number=1285010 OR docket1='1285010' OR docket2='1285010' OR docket3='1285010'");
await censusSearchCheck("probe: three words", `${nameHas("SWIFT")} AND ${nameHas("TRANSPORTATION")} AND ${nameHas("ARIZONA")}`, BIGGEST_FIRST);
await censusSearchCheck("probe: legal name only, common word", "legal_name like '%TRUCKING%'", BIGGEST_FIRST);
await censusSearchCheck("probe: starts with", "starts_with(legal_name, 'WERNER ENT')", BIGGEST_FIRST);

if (process.env.FMCSA_WEBKEY) {
  try {
    // Optional QCMobile key: confirm it is accepted.
    const res = await fetch(`https://mobile.fmcsa.dot.gov/qc/services/carriers/2800?webKey=${encodeURIComponent(process.env.FMCSA_WEBKEY)}`, { signal: timeout() });
    if (res.ok) console.log("✅ FMCSA QCMobile key works (optional).");
    else if (res.status === 401 || res.status === 403) console.error("❌ FMCSA rejected the WebKey. Check FMCSA_WEBKEY.");
    else console.warn(`⚠️  FMCSA check returned HTTP ${res.status}.`);
  } catch (e) {
    console.warn("⚠️  Couldn't reach FMCSA to check the key:", e.message);
  }
}
