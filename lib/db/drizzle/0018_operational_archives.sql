CREATE TABLE IF NOT EXISTS operational_archive_batches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind varchar(24) NOT NULL CHECK(kind IN ('activity','operations')),
 title text NOT NULL,
 reason text NOT NULL,
 counts jsonb NOT NULL,
 created_by uuid REFERENCES users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 restored_at timestamptz,
 restored_by uuid REFERENCES users(id) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS operational_archive_created_idx ON operational_archive_batches (created_at);
--> statement-breakpoint
ALTER TABLE activities ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS activities_archive_batch_idx ON activities(archive_batch_id);
--> statement-breakpoint
ALTER TABLE requests ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS requests_archive_batch_idx ON requests(archive_batch_id);
--> statement-breakpoint
ALTER TABLE media_publications ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS media_publications_archive_batch_idx ON media_publications(archive_batch_id);
--> statement-breakpoint
ALTER TABLE documents ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS documents_archive_batch_idx ON documents(archive_batch_id);
--> statement-breakpoint
ALTER TABLE reports ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS reports_archive_batch_idx ON reports(archive_batch_id);
--> statement-breakpoint
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS archive_batch_id uuid REFERENCES operational_archive_batches(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS notifications_archive_batch_idx ON notifications(archive_batch_id);
--> statement-breakpoint
-- Prevent late child writes after a parent was archived in another transaction.
CREATE OR REPLACE FUNCTION pnigvs_archive_parent_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE active_parent uuid;
BEGIN
  IF NEW.activity_id IS NOT NULL THEN
    SELECT id INTO active_parent FROM activities WHERE id = NEW.activity_id AND archive_batch_id IS NULL FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Activité archivée ou inexistante' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS pnigvs_requests_archive_parent ON requests;
CREATE TRIGGER pnigvs_requests_archive_parent BEFORE INSERT OR UPDATE OF activity_id ON requests
FOR EACH ROW EXECUTE FUNCTION pnigvs_archive_parent_check();
--> statement-breakpoint
DROP TRIGGER IF EXISTS pnigvs_media_archive_parent ON media_publications;
CREATE TRIGGER pnigvs_media_archive_parent BEFORE INSERT OR UPDATE OF activity_id ON media_publications
FOR EACH ROW EXECUTE FUNCTION pnigvs_archive_parent_check();

--> statement-breakpoint
-- A reminder computed just before archival must not recreate a visible alert afterwards.
CREATE OR REPLACE FUNCTION pnigvs_archive_notification_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE batch_id uuid;
BEGIN
  IF NEW.resource_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.resource_type = 'activity' THEN
    SELECT archive_batch_id INTO batch_id FROM activities WHERE id=NEW.resource_id FOR SHARE;
  ELSIF NEW.resource_type = 'request' THEN
    SELECT archive_batch_id INTO batch_id FROM requests WHERE id=NEW.resource_id FOR SHARE;
  ELSIF NEW.resource_type IN ('media','media_publication') THEN
    SELECT archive_batch_id INTO batch_id FROM media_publications WHERE id=NEW.resource_id FOR SHARE;
  END IF;
  IF batch_id IS NOT NULL THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS pnigvs_notifications_archive_guard ON notifications;
CREATE TRIGGER pnigvs_notifications_archive_guard BEFORE INSERT ON notifications
FOR EACH ROW EXECUTE FUNCTION pnigvs_archive_notification_guard();
