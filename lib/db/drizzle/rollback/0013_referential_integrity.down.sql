-- Retour arrière 0013 : suppression des contraintes et index ajoutés.
-- Les données ne sont pas modifiées.

ALTER TABLE "partner_promotions" DROP CONSTRAINT IF EXISTS "partner_promotions_published_by_users_id_fk";
ALTER TABLE "partner_promotions" DROP CONSTRAINT IF EXISTS "partner_promotions_created_by_users_id_fk";
ALTER TABLE "audit_logs" DROP CONSTRAINT IF EXISTS "audit_logs_user_id_users_id_fk";
ALTER TABLE "media_publication_status_history" DROP CONSTRAINT IF EXISTS "media_publication_status_history_changed_by_users_id_fk";
ALTER TABLE "media_publications" DROP CONSTRAINT IF EXISTS "media_publications_created_by_users_id_fk";
ALTER TABLE "request_status_history" DROP CONSTRAINT IF EXISTS "request_status_history_changed_by_users_id_fk";
ALTER TABLE "requests" DROP CONSTRAINT IF EXISTS "requests_created_by_users_id_fk";
ALTER TABLE "activities" DROP CONSTRAINT IF EXISTS "activities_created_by_users_id_fk";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_generated_by_users_id_fk";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_establishment_id_establishments_id_fk";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_drena_id_drena_id_fk";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_region_id_regions_id_fk";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_drena_id_drena_id_fk";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_establishment_id_establishments_id_fk";
ALTER TABLE "documents" DROP CONSTRAINT IF EXISTS "documents_uploaded_by_users_id_fk";
ALTER TABLE "user_roles" DROP CONSTRAINT IF EXISTS "user_roles_establishment_id_establishments_id_fk";
ALTER TABLE "user_roles" DROP CONSTRAINT IF EXISTS "user_roles_ddena_id_ddena_id_fk";
ALTER TABLE "user_roles" DROP CONSTRAINT IF EXISTS "user_roles_drena_id_drena_id_fk";
ALTER TABLE "user_roles" DROP CONSTRAINT IF EXISTS "user_roles_region_id_regions_id_fk";
DROP INDEX IF EXISTS "user_roles_ddena_id_idx";
DROP INDEX IF EXISTS "user_roles_drena_id_idx";
DROP INDEX IF EXISTS "user_roles_region_id_idx";
