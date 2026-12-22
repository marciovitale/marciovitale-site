CREATE TABLE "flipbooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_id" uuid NOT NULL,
	"title" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"draft_pages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"published" jsonb,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flipbook_pages_array" CHECK (jsonb_typeof("flipbooks"."draft_pages") = 'array')
);
--> statement-breakpoint
ALTER TABLE "flipbooks" ADD CONSTRAINT "flipbooks_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flipbooks_collection_idx" ON "flipbooks" USING btree ("collection_id","sort");--> statement-breakpoint
-- O flipbook deixa de ser montado automaticamente. Cada coleção com obras ganha uma montagem inicial na mesma
-- ordem de hoje; só o da Geometria Caótica, que já está no ar, nasce liberado.
INSERT INTO "flipbooks" ("collection_id", "title", "draft_pages")
SELECT c."id", c."title",
	jsonb_agg(jsonb_build_object('kind', 'artwork', 'artworkId', a."id", 'caption', null, 'hideCaption', false) ORDER BY ca."position", a."inventory_code")
FROM "collections" c
JOIN "collection_artworks" ca ON ca."collection_id" = c."id"
JOIN "artworks" a ON a."id" = ca."artwork_id"
GROUP BY c."id", c."title";--> statement-breakpoint
UPDATE "flipbooks" f
SET "published" = jsonb_build_object('title', f."title", 'pages', f."draft_pages"), "published_at" = now()
FROM "collections" c
WHERE c."id" = f."collection_id" AND c."code" = 'MV-GC' AND c."is_public";
