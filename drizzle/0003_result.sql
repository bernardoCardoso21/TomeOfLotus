CREATE TABLE "result" (
	"decklist_id" uuid NOT NULL,
	"opponent_hero_card_id" text NOT NULL,
	"wins" integer NOT NULL,
	"losses" integer NOT NULL,
	CONSTRAINT "result_decklist_id_opponent_hero_card_id_pk" PRIMARY KEY("decklist_id","opponent_hero_card_id")
);
--> statement-breakpoint
ALTER TABLE "decklist" ADD COLUMN "results_fetched_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "result" ADD CONSTRAINT "result_decklist_id_decklist_id_fk" FOREIGN KEY ("decklist_id") REFERENCES "public"."decklist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result" ADD CONSTRAINT "result_opponent_hero_card_id_card_id_fk" FOREIGN KEY ("opponent_hero_card_id") REFERENCES "public"."card"("id") ON DELETE no action ON UPDATE no action;