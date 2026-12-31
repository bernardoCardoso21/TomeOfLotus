-- Every list so far is the one its article was created from.
ALTER TABLE "decklist" ADD COLUMN "is_creation_list" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "decklist" ALTER COLUMN "is_creation_list" DROP DEFAULT;
