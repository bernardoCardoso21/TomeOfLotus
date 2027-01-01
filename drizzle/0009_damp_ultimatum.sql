CREATE TYPE "public"."hero_side" AS ENUM('front', 'back');--> statement-breakpoint
ALTER TABLE "article" ADD COLUMN "hero_side" "hero_side" DEFAULT 'front' NOT NULL;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "has_back" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "back_image_url" text;--> statement-breakpoint
-- Saved links have no back, and a card named after a back may have the front's picture.
UPDATE "card" SET "image_url" = NULL, "image_checked_at" = NULL;