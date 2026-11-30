CREATE TABLE "visit_days" (
	"day" date NOT NULL,
	"source" text NOT NULL,
	"campaign" text DEFAULT '' NOT NULL,
	"landing" text NOT NULL,
	"visits" integer DEFAULT 0 NOT NULL,
	"member_visits" integer DEFAULT 0 NOT NULL,
	"signup_views" integer DEFAULT 0 NOT NULL,
	"code_requests" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "visit_days_day_source_campaign_landing_pk" PRIMARY KEY("day","source","campaign","landing")
);
--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "campaign" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "landing" text;