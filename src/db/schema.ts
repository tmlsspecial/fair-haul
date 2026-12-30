import { pgTable, uuid, text, integer, timestamp, date, primaryKey } from "drizzle-orm/pg-core";

/**
 * The tables of the old driver pay site (drivers, statements, ratings, carriers, the star store) were dropped on
 * Dec 29, 2026, at the owner's request, by migration 0006. What is left is below.
 * Visits are stored as daily totals only. No row describes one visitor, and no IP or device id is kept with them.
 */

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
    memberVisits: integer("member_visits").notNull().default(0), // of those, by people already signed in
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
