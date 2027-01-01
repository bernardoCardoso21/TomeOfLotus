ALTER TABLE "card" ADD COLUMN "image_checked_at" timestamp with time zone;--> statement-breakpoint
UPDATE "card" SET "image_url" = NULL;
