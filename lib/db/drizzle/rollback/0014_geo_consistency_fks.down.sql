-- Retour arrière 0014 : FK composites et index uniques techniques.
-- Les FK simples d'origine (0000) restent en place.

ALTER TABLE "localities" DROP CONSTRAINT IF EXISTS "localities_drena_region_fk";
ALTER TABLE "establishments" DROP CONSTRAINT IF EXISTS "establishments_locality_geo_fk";
ALTER TABLE "establishments" DROP CONSTRAINT IF EXISTS "establishments_drena_region_fk";
DROP INDEX IF EXISTS "localities_id_region_drena_uidx";
DROP INDEX IF EXISTS "drena_id_region_uidx";
