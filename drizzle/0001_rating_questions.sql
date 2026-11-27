ALTER TABLE "ratings" ALTER COLUMN "recommend" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "detention_pay" text;--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "layover_pay" text;--> statement-breakpoint
ALTER TABLE "ratings" ADD COLUMN "equipment" text;