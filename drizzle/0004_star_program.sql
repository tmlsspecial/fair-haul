CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" serial NOT NULL,
	"driver_id" uuid NOT NULL,
	"product_id" uuid,
	"product_name" text NOT NULL,
	"size" text,
	"stars" integer NOT NULL,
	"status" text DEFAULT 'placed' NOT NULL,
	"ship_name" text,
	"ship_line1" text,
	"ship_line2" text,
	"ship_city" text,
	"ship_state" text,
	"ship_zip" text,
	"tracking" text,
	"placed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"address_erased_at" timestamp with time zone,
	CONSTRAINT "orders_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"blurb" text NOT NULL,
	"kind" text DEFAULT 'tools' NOT NULL,
	"photo" text,
	"stars" integer,
	"sizes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"stock" integer,
	"active" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "star_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"driver_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"stars" integer NOT NULL,
	"week" text,
	"statement_id" uuid,
	"invited_driver_id" uuid,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "founding_number" integer;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "invite_code" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "invited_by" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "star_events" ADD CONSTRAINT "star_events_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "star_events" ADD CONSTRAINT "star_events_statement_id_statements_id_fk" FOREIGN KEY ("statement_id") REFERENCES "public"."statements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "star_events" ADD CONSTRAINT "star_events_invited_driver_id_drivers_id_fk" FOREIGN KEY ("invited_driver_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "star_events" ADD CONSTRAINT "star_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_driver_idx" ON "orders" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "star_events_driver_idx" ON "star_events" USING btree ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "star_events_statement_idx" ON "star_events" USING btree ("kind","statement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "star_events_week_idx" ON "star_events" USING btree ("driver_id","kind","week");--> statement-breakpoint
CREATE UNIQUE INDEX "star_events_invite_idx" ON "star_events" USING btree ("kind","invited_driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "star_events_order_idx" ON "star_events" USING btree ("kind","order_id");--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_invited_by_drivers_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_founding_number_unique" UNIQUE("founding_number");--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_invite_code_unique" UNIQUE("invite_code");