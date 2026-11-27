import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

/**
 * Privacy rules baked into this schema:
 * - We never store a CDL number, a CDL photo, or a settlement file. Only a hash of the file (to catch duplicates)
 *   and the numbers we read from it.
 * - Nothing here stores a face template or any biometric data.
 * - IPs and device ids are stored only as salted hashes, for fraud pattern checks.
 */

export const drivers = pgTable("drivers", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").notNull().unique(), // E.164, one account per phone
  legalName: text("legal_name"), // as read from the CDL
  nameKey: text("name_key"), // normalized, used to match settlement names
  cdlClass: text("cdl_class"),
  cdlState: text("cdl_state"),
  cdlExpires: date("cdl_expires"),
  equipment: text("equipment"), // what they run: dry_van | reefer | flatbed | box_truck | car_hauler
  // pending_cdl -> verified | flagged | rejected
  status: text("status").notNull().default("pending_cdl"),
  flagReasons: jsonb("flag_reasons").$type<string[]>().notNull().default([]),
  signupIpHash: text("signup_ip_hash"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
});

/** Only used in dev mode, when Twilio Verify isn't configured. */
export const otpCodes = pgTable("otp_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  phone: text("phone").notNull(),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const carriers = pgTable(
  "carriers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dot: text("dot").notNull().unique(),
    mc: text("mc"),
    legalName: text("legal_name").notNull(),
    nameKey: text("name_key").notNull(),
    state: text("state"), // physical address state, 2 letters
    city: text("city"),
    authorityActive: boolean("authority_active"),
    powerUnits: integer("power_units"),
    fmcsaCheckedAt: timestamp("fmcsa_checked_at", { withTimezone: true }),
    claimed: boolean("claimed").notNull().default(false),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("carriers_name_key_idx").on(t.nameKey), index("carriers_state_idx").on(t.state)],
);

export const statements = pgTable(
  "statements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id, { onDelete: "cascade" }),
    carrierId: uuid("carrier_id").references(() => carriers.id),
    fileHash: text("file_hash").notNull(),
    payPeriodStart: date("pay_period_start"),
    payPeriodEnd: date("pay_period_end"),
    payType: text("pay_type"), // cpm | percent | owner_op | hourly | other
    equipment: text("equipment").notNull().default("dry_van"), // dry_van | reefer | flatbed | box_truck | car_hauler
    miles: integer("miles"),
    ratePerMile: doublePrecision("rate_per_mile"), // dollars
    grossCents: integer("gross_cents"),
    deductionsCents: integer("deductions_cents"),
    netCents: integer("net_cents"),
    nameOnStatement: text("name_on_statement"),
    carrierNameOnStatement: text("carrier_name_on_statement"),
    extracted: jsonb("extracted").$type<Record<string, unknown>>(), // raw AI output, numbers only, no file
    driverEdited: boolean("driver_edited").notNull().default(false),
    // pending_confirm -> verified | flagged | rejected
    status: text("status").notNull().default("pending_confirm"),
    flagReasons: jsonb("flag_reasons").$type<string[]>().notNull().default([]),
    ipHash: text("ip_hash"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("statements_file_hash_idx").on(t.fileHash),
    index("statements_carrier_idx").on(t.carrierId),
    index("statements_driver_idx").on(t.driverId),
  ],
);

export const ratings = pgTable(
  "ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    statementId: uuid("statement_id")
      .notNull()
      .references(() => statements.id, { onDelete: "cascade" }),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id, { onDelete: "cascade" }),
    carrierId: uuid("carrier_id")
      .notNull()
      .references(() => carriers.id),
    payAsPromised: text("pay_as_promised").notNull(), // yes | mostly | no
    homeTime: text("home_time").notNull(), // yes | sometimes | no
    recommend: text("recommend"), // retired question (yes | maybe | no), kept for older ratings
    detentionPay: text("detention_pay"), // yes | sometimes | no
    layoverPay: text("layover_pay"), // yes | sometimes | no
    equipment: text("equipment"), // good | ok | bad
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ratings_statement_idx").on(t.statementId)],
);

/** Audit trail for the owner's review decisions. */
export const reviewActions = pgTable("review_actions", {
  id: uuid("id").primaryKey().defaultRandom(),
  statementId: uuid("statement_id").references(() => statements.id, { onDelete: "cascade" }),
  driverId: uuid("driver_id").references(() => drivers.id, { onDelete: "cascade" }),
  action: text("action").notNull(), // approve | reject
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Driver = typeof drivers.$inferSelect;
export type Carrier = typeof carriers.$inferSelect;
export type Statement = typeof statements.$inferSelect;
export type Rating = typeof ratings.$inferSelect;
