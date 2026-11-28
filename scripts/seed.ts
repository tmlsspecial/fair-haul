/**
 * Demo data for local development only. Every row is marked is_demo.
 * DOT numbers start at 900000001, far above any real USDOT number, so they can't collide with real carriers.
 *
 *   npm run seed         add demo data
 *   npm run seed:clear   remove all demo data
 */
import { eq } from "drizzle-orm";
import { db, schema } from "../src/db";
import { companyKey, nameKey } from "../src/lib/names";

const CARRIERS: { name: string; state: string; city: string; base: number; spread: number; acc: number; home: number; drivers: number }[] = [
  { name: "GHI FREIGHT LLC", state: "IL", city: "Joliet", base: 2080, spread: 180, acc: 0.94, home: 0.88, drivers: 12 },
  { name: "JKL CARRIERS INC", state: "TX", city: "Dallas", base: 2010, spread: 160, acc: 0.9, home: 0.8, drivers: 9 },
  { name: "MNO LOGISTICS", state: "OH", city: "Columbus", base: 1975, spread: 150, acc: 0.88, home: 0.85, drivers: 10 },
  { name: "DEF TRANSPORT INC", state: "IL", city: "Elgin", base: 1940, spread: 140, acc: 0.9, home: 0.96, drivers: 15 },
  { name: "PQR EXPRESS INC", state: "GA", city: "Atlanta", base: 1905, spread: 170, acc: 0.85, home: 0.78, drivers: 8 },
  { name: "ABC TRUCKING INC", state: "IL", city: "Bolingbrook", base: 1720, spread: 200, acc: 0.92, home: 0.6, drivers: 11 },
  { name: "STU HAULING LLC", state: "IN", city: "Gary", base: 1810, spread: 150, acc: 0.75, home: 0.7, drivers: 7 },
  { name: "VWX LINES INC", state: "TX", city: "Laredo", base: 1650, spread: 220, acc: 0.65, home: 0.72, drivers: 9 },
  { name: "YZA FREIGHT CORP", state: "CA", city: "Fontana", base: 2150, spread: 260, acc: 0.8, home: 0.55, drivers: 6 },
  { name: "BCD TRANSPORT LLC", state: "WI", city: "Green Bay", base: 1880, spread: 130, acc: 0.95, home: 0.9, drivers: 5 },
  { name: "EFG TRUCKING INC", state: "MO", city: "St. Louis", base: 1790, spread: 160, acc: 0.82, home: 0.8, drivers: 1 }, // below threshold on purpose: one driver never ranks
];

// Deterministic pseudo-random numbers so the demo looks the same every time.
let s = 42;
const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(p: number, a: T, b: T, c: T) => { const r = rand(); return r < p ? a : r < p + (1 - p) / 2 ? b : c; };

async function clear() {
  await db.delete(schema.drivers).where(eq(schema.drivers.isDemo, true)); // cascades statements + ratings
  await db.delete(schema.carriers).where(eq(schema.carriers.isDemo, true));
}

async function seed() {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to seed demo data in production.");
  }
  await clear();
  const today = new Date();
  let driverNo = 0;

  for (const [i, c] of CARRIERS.entries()) {
    const [carrier] = await db
      .insert(schema.carriers)
      .values({
        dot: String(900000001 + i),
        legalName: c.name,
        nameKey: companyKey(c.name),
        state: c.state,
        city: c.city,
        authorityActive: true,
        isDemo: true,
      })
      .returning();

    for (let d = 0; d < c.drivers; d++) {
      driverNo++;
      const legalName = `Demo Driver ${driverNo}`;
      const [driver] = await db
        .insert(schema.drivers)
        .values({
          phone: `+1555${String(driverNo).padStart(7, "0")}`,
          legalName,
          nameKey: nameKey(legalName),
          cdlClass: "A",
          equipment: "dry_van",
          cdlState: c.state,
          status: "verified",
          isDemo: true,
          verifiedAt: today,
        })
        .returning();

      const payType = rand() < 0.65 ? "cpm" : rand() < 0.8 ? "percent" : "owner_op";
      const driverBase = c.base + (rand() - 0.5) * c.spread;
      const weeks = 1 + Math.floor(rand() * 4);
      let lastStatementId = "";
      for (let w = 0; w < weeks; w++) {
        const end = new Date(today.getTime() - (5 + w * 7) * 86_400_000);
        const net = Math.round((driverBase + (rand() - 0.5) * 160) * 100);
        const [st] = await db
          .insert(schema.statements)
          .values({
            driverId: driver.id,
            carrierId: carrier.id,
            fileHash: `demo-${driverNo}-${w}`,
            payPeriodStart: new Date(end.getTime() - 6 * 86_400_000).toISOString().slice(0, 10),
            payPeriodEnd: end.toISOString().slice(0, 10),
            payType,
            equipment: "dry_van",
            miles: 2000 + Math.floor(rand() * 900),
            netCents: net,
            grossCents: net + 6000,
            deductionsCents: 6000,
            nameOnStatement: legalName,
            status: "verified",
            isDemo: true,
            confirmedAt: end,
          })
          .returning();
        lastStatementId = st.id;
      }
      await db.insert(schema.ratings).values({
        statementId: lastStatementId,
        driverId: driver.id,
        carrierId: carrier.id,
        payAsPromised: pick(c.acc, "yes", "mostly", "no"),
        homeTime: pick(c.home, "yes", "sometimes", "no"),
        detentionPay: pick(c.acc - 0.15, "yes", "sometimes", "no"),
        layoverPay: pick(c.acc - 0.25, "yes", "sometimes", "no"),
        equipment: pick(c.home, "good", "ok", "bad"),
      });
    }
  }
  console.log(`Seeded ${CARRIERS.length} demo carriers and ${driverNo} demo drivers.`);
}

(process.argv.includes("--clear") ? clear().then(() => console.log("Demo data removed.")) : seed())
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
