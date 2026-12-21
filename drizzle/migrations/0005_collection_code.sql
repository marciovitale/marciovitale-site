ALTER TABLE "collections" ADD COLUMN "code" text;--> statement-breakpoint
ALTER TABLE "skus" ADD COLUMN "collection_id" uuid;--> statement-breakpoint
ALTER TABLE "skus" ADD CONSTRAINT "skus_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_code_unique" UNIQUE("code");--> statement-breakpoint
UPDATE "collections" SET "code" = 'MV-GC' WHERE "slug" = 'geometria-caotica' AND "code" IS NULL;--> statement-breakpoint
UPDATE "collections" SET "code" = 'MV-AA' WHERE "slug" = 'abstrato-absurdo' AND "code" IS NULL;--> statement-breakpoint
UPDATE "collections" SET "code" = 'MV-COL-' || upper(substr(replace("id"::text, '-', ''), 1, 6)) WHERE "code" IS NULL;--> statement-breakpoint
ALTER TABLE "collections" ALTER COLUMN "code" SET NOT NULL;
