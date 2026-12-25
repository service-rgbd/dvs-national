-- Alignement additif journal ↔ schéma Drizzle.
-- documents.category / file_name / is_public et activities.type=text
-- existent dans le schéma TypeScript mais pas dans 0000-0010.
-- Pas de correction silencieuse : si file_name reste NULL sur des lignes
-- existantes, la migration s'arrête (décision métier de reprise).

ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "category" varchar(64) DEFAULT 'autre' NOT NULL;
--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "is_public" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "file_name" varchar(255);
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "documents" WHERE "file_name" IS NULL) THEN
    RAISE EXCEPTION 'LOT3 0012: documents.file_name NULL — reprise manuelle requise, aucune valeur inventée';
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "documents" ALTER COLUMN "file_name" SET NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_category_idx" ON "documents" ("category");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "documents_is_public_idx" ON "documents" ("is_public");
--> statement-breakpoint
ALTER TABLE "activities" ALTER COLUMN "type" TYPE text;
