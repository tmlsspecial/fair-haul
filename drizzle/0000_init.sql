CREATE TABLE "carriers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dot" text NOT NULL,
	"mc" text,
	"legal_name" text NOT NULL,
	"name_key" text NOT NULL,
	"state" text,
	"city" text,
	"authority_active" boolean,
	"power_units" integer,
	"fmcsa_checked_at" timestamp with time zone,
	"claimed" boolean DEFAULT false NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "carriers_dot_unique" UNIQUE("dot")
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"legal_name" text,
	"name_key" text,
	"cdl_class" text,
	"cdl_state" text,
	"cdl_expires" date,
	"status" text DEFAULT 'pending_cdl' NOT NULL,
	"flag_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"signup_ip_hash" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_at" timestamp with time zone,
	CONSTRAINT "drivers_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ratings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"statement_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"carrier_id" uuid NOT NULL,
	"pay_as_promised" text NOT NULL,
	"home_time" text NOT NULL,
	"recommend" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"statement_id" uuid,
	"driver_id" uuid,
	"action" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "statements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"driver_id" uuid NOT NULL,
	"carrier_id" uuid,
	"file_hash" text NOT NULL,
	"pay_period_start" date,
	"pay_period_end" date,
	"pay_type" text,
	"equipment" text DEFAULT 'dry_van' NOT NULL,
	"miles" integer,
	"rate_per_mile" double precision,
	"gross_cents" integer,
	"deductions_cents" integer,
	"net_cents" integer,
	"name_on_statement" text,
	"carrier_name_on_statement" text,
	"extracted" jsonb,
	"driver_edited" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'pending_confirm' NOT NULL,
	"flag_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ip_hash" text,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_statement_id_statements_id_fk" FOREIGN KEY ("statement_id") REFERENCES "public"."statements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_carrier_id_carriers_id_fk" FOREIGN KEY ("carrier_id") REFERENCES "public"."carriers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_actions" ADD CONSTRAINT "review_actions_statement_id_statements_id_fk" FOREIGN KEY ("statement_id") REFERENCES "public"."statements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_actions" ADD CONSTRAINT "review_actions_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "statements" ADD CONSTRAINT "statements_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "statements" ADD CONSTRAINT "statements_carrier_id_carriers_id_fk" FOREIGN KEY ("carrier_id") REFERENCES "public"."carriers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "carriers_name_key_idx" ON "carriers" USING btree ("name_key");--> statement-breakpoint
CREATE INDEX "carriers_state_idx" ON "carriers" USING btree ("state");--> statement-breakpoint
CREATE UNIQUE INDEX "ratings_statement_idx" ON "ratings" USING btree ("statement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "statements_file_hash_idx" ON "statements" USING btree ("file_hash");--> statement-breakpoint
CREATE INDEX "statements_carrier_idx" ON "statements" USING btree ("carrier_id");--> statement-breakpoint
CREATE INDEX "statements_driver_idx" ON "statements" USING btree ("driver_id");