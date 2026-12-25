-- Retour arrière 0012.
-- DROP COLUMN est destructif pour category / file_name / is_public.
-- activities.type revient à varchar(64) : échec si une valeur dépasse 64 caractères.
-- Sauvegarde obligatoire avant exécution.

DROP INDEX IF EXISTS "documents_is_public_idx";
DROP INDEX IF EXISTS "documents_category_idx";
ALTER TABLE "documents" DROP COLUMN IF EXISTS "is_public";
ALTER TABLE "documents" DROP COLUMN IF EXISTS "file_name";
ALTER TABLE "documents" DROP COLUMN IF EXISTS "category";
ALTER TABLE "activities" ALTER COLUMN "type" TYPE varchar(64);
