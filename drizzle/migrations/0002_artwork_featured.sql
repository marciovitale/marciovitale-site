ALTER TABLE "artworks" ADD COLUMN "featured" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "artworks" ADD COLUMN "featured_position" integer DEFAULT 0 NOT NULL;