ALTER TABLE "establishments"
  ADD COLUMN IF NOT EXISTS "portal_activity_authorized" boolean DEFAULT true NOT NULL;

ALTER TABLE "media_publications"
  ADD COLUMN IF NOT EXISTS "album_phase" varchar(16) DEFAULT 'after' NOT NULL;

CREATE INDEX IF NOT EXISTS "media_publications_album_phase_idx" ON "media_publications" ("album_phase");
