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
  primaryKey,
  serial,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/**
 * Privacy rules baked into this schema:
 * - We never store a CDL number, a CDL photo, or a settlement file. Only a hash of the file (to catch duplicates)
 *   and the numbers we read from it.
 * - Nothing here stores a face template or any biometric data.
 * - IPs and device ids are stored only as salted hashes, for fraud pattern checks.
 * - Visits are stored as daily totals only. No row describes one visitor, and no IP or device id is kept with them.
 * - A home address is stored only on a store order, typed by the driver at checkout, and is erased 60 days after the
 *   order is shipped or cancelled (lib/stars.ts, lib/star-program.ts).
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
  // How this driver first arrived, e.g. "instagram" / "ta-joliet" / "/rankings". Labels only. See lib/visit-source.ts.
  source: text("source"),
  campaign: text("campaign"),
  landing: text("landing"),
  // Star program (lib/stars.ts). A founding number means this driver is one of the first 1,000 and earns stars.
  foundingNumber: integer("founding_number").unique(),
  inviteCode: text("invite_code").unique(), // six characters, on the driver's personal invite link
  invitedBy: uuid("invited_by").references((): AnyPgColumn => drivers.id, { onDelete: "set null" }), // whose link or code they signed up with
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
});

/**
 * Daily visit totals. One row is a count for one day, one arrival label and one kind of landing page.
 * A visit is one browser tab session. Nothing in a row can be tied to a person.
 */
export const visitDays = pgTable(
  "visit_days",
  {
    day: date("day").notNull(), // calendar day in America/Chicago
    source: text("source").notNull(), // "instagram", "google", "direct", ...
    campaign: text("campaign").notNull().default(""),
    landing: text("landing").notNull(), // page pattern, never an id: "/", "/rankings", "/carriers/:id"
    visits: integer("visits").notNull().default(0),
    memberVisits: integer("member_visits").notNull().default(0), // of those, by drivers already signed in
    signupViews: integer("signup_views").notNull().default(0), // visits that opened the sign-up page
    codeRequests: integer("code_requests").notNull().default(0), // new phone numbers that asked for a code
  },
  (t) => [primaryKey({ columns: [t.day, t.source, t.campaign, t.landing] })],
);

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

/** Switches the owner flips in the owner page, e.g. stars_program = "on". */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Gear in the star store. Drivers see an item only when the owner has priced it and ticked it. */
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  blurb: text("blurb").notNull(), // one line: why a driver wants it
  kind: text("kind").notNull().default("tools"), // tools | cab | load | wear: picks the drawing until there is a photo
  photo: text("photo"), // file name under /public/store: a drawing for each of the owner's 12 picks, or a photo of the real item
  stars: integer("stars"), // the price. Null until the owner sets it
  sizes: jsonb("sizes").$type<string[]>().notNull().default([]),
  stock: integer("stock"), // null = not counted
  active: boolean("active").notNull().default(false),
  sort: integer("sort").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One item a driver got with stars. The ship-to lines are the only home address the site ever holds. */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("number").notNull().unique(), // what the driver and the owner call the order
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    productName: text("product_name").notNull(), // as it was when ordered
    size: text("size"),
    stars: integer("stars").notNull(),
    status: text("status").notNull().default("placed"), // placed -> shipped | cancelled
    shipName: text("ship_name"),
    shipLine1: text("ship_line1"),
    shipLine2: text("ship_line2"),
    shipCity: text("ship_city"),
    shipState: text("ship_state"),
    shipZip: text("ship_zip"),
    tracking: text("tracking"),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }), // when it was shipped or cancelled
    addressErasedAt: timestamp("address_erased_at", { withTimezone: true }),
  },
  (t) => [index("orders_driver_idx").on(t.driverId), index("orders_status_idx").on(t.status)],
);

/**
 * The star ledger. A driver's balance is the sum of their rows; nothing is ever edited to change a balance.
 * The unique indexes are what make an award happen once: one per statement, one per calendar week, one per
 * invited driver, one charge and one refund per order.
 */
export const starEvents = pgTable(
  "star_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // statement | invite | order | refund | reversal (a statement's stars taken back) | invite_back
    stars: integer("stars").notNull(), // + earned or given back, - spent or taken back
    week: text("week"), // statement awards only: "2026-W48"
    statementId: uuid("statement_id").references(() => statements.id, { onDelete: "set null" }),
    invitedDriverId: uuid("invited_driver_id").references(() => drivers.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("star_events_driver_idx").on(t.driverId),
    uniqueIndex("star_events_statement_idx").on(t.kind, t.statementId),
    uniqueIndex("star_events_week_idx").on(t.driverId, t.kind, t.week),
    uniqueIndex("star_events_invite_idx").on(t.kind, t.invitedDriverId),
    uniqueIndex("star_events_order_idx").on(t.kind, t.orderId),
  ],
);

export type Driver = typeof drivers.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type Carrier = typeof carriers.$inferSelect;
export type Statement = typeof statements.$inferSelect;
export type Rating = typeof ratings.$inferSelect;
