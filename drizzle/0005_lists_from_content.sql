ALTER TABLE "decklist" DROP CONSTRAINT "decklist_section_id_section_id_fk";
--> statement-breakpoint
ALTER TABLE "decklist" DROP COLUMN "section_id";--> statement-breakpoint
ALTER TABLE "decklist" DROP COLUMN "block_id";