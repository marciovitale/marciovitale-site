-- Busca full-text em português sobre documentos publicados.
CREATE INDEX IF NOT EXISTS "search_documents_fts_idx" ON "search_documents"
  USING GIN (to_tsvector('portuguese', coalesce("title",'') || ' ' || coalesce("summary",'') || ' ' || coalesce("body",'')));
--> statement-breakpoint
-- Versão publicada é imutável: impede UPDATE de conteúdo em versões já publicadas.
CREATE OR REPLACE FUNCTION content_versions_immutable() RETURNS trigger AS $$
BEGIN
  IF OLD.published_at IS NOT NULL AND (
       NEW.title IS DISTINCT FROM OLD.title OR NEW.body_md IS DISTINCT FROM OLD.body_md OR
       NEW.summary IS DISTINCT FROM OLD.summary OR NEW.content_id IS DISTINCT FROM OLD.content_id OR
       NEW.version_no IS DISTINCT FROM OLD.version_no) THEN
    RAISE EXCEPTION 'published content_version % is immutable', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER content_versions_immutable_trg BEFORE UPDATE ON content_versions
  FOR EACH ROW EXECUTE FUNCTION content_versions_immutable();
--> statement-breakpoint
-- Ponteiros de versão pertencem ao mesmo conteúdo.
CREATE OR REPLACE FUNCTION contents_version_owner() RETURNS trigger AS $$
BEGIN
  IF NEW.published_version_id IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM content_versions v WHERE v.id = NEW.published_version_id AND v.content_id = NEW.id) THEN
    RAISE EXCEPTION 'published_version_id does not belong to content %', NEW.id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW.draft_version_id IS NOT NULL AND NOT EXISTS (
     SELECT 1 FROM content_versions v WHERE v.id = NEW.draft_version_id AND v.content_id = NEW.id) THEN
    RAISE EXCEPTION 'draft_version_id does not belong to content %', NEW.id USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER contents_version_owner_trg BEFORE INSERT OR UPDATE ON contents
  FOR EACH ROW EXECUTE FUNCTION contents_version_owner();
--> statement-breakpoint
-- Registros financeiros não podem ser apagados.
CREATE OR REPLACE FUNCTION forbid_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'deleting % is forbidden', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER orders_no_delete BEFORE DELETE ON orders FOR EACH ROW EXECUTE FUNCTION forbid_delete();
--> statement-breakpoint
CREATE TRIGGER payments_no_delete BEFORE DELETE ON payments FOR EACH ROW EXECUTE FUNCTION forbid_delete();
--> statement-breakpoint
CREATE TRIGGER order_items_no_delete BEFORE DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION forbid_delete();
