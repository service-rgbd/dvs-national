-- Intégrité référentielle additive.
-- Échoue si le préflight détecte des orphelins : aucune suppression,
-- aucun rattachement silencieux.
-- ON DELETE : SET NULL pour auteurs / historiques (conservation des traces) ;
-- RESTRICT pour le périmètre user_roles (un rôle territorial ne doit pas
-- perdre silencieusement son rattachement).
-- establishment_code : PAS d'unicité globale.

DO $$
DECLARE
  n integer;
BEGIN
  SELECT count(*) INTO n FROM user_roles ur LEFT JOIN regions r ON r.id = ur.region_id
    WHERE ur.region_id IS NOT NULL AND r.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % user_roles.region_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM user_roles ur LEFT JOIN drena d ON d.id = ur.drena_id
    WHERE ur.drena_id IS NOT NULL AND d.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % user_roles.drena_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM user_roles ur LEFT JOIN ddena d ON d.id = ur.ddena_id
    WHERE ur.ddena_id IS NOT NULL AND d.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % user_roles.ddena_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM user_roles ur LEFT JOIN establishments e ON e.id = ur.establishment_id
    WHERE ur.establishment_id IS NOT NULL AND e.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % user_roles.establishment_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM documents d LEFT JOIN users u ON u.id = d.uploaded_by
    WHERE d.uploaded_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % documents.uploaded_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM documents d LEFT JOIN establishments e ON e.id = d.establishment_id
    WHERE d.establishment_id IS NOT NULL AND e.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % documents.establishment_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM documents d LEFT JOIN drena r ON r.id = d.drena_id
    WHERE d.drena_id IS NOT NULL AND r.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % documents.drena_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM reports rp LEFT JOIN regions r ON r.id = rp.region_id
    WHERE rp.region_id IS NOT NULL AND r.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % reports.region_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM reports rp LEFT JOIN drena d ON d.id = rp.drena_id
    WHERE rp.drena_id IS NOT NULL AND d.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % reports.drena_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM reports rp LEFT JOIN establishments e ON e.id = rp.establishment_id
    WHERE rp.establishment_id IS NOT NULL AND e.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % reports.establishment_id orphelins', n; END IF;

  SELECT count(*) INTO n FROM reports rp LEFT JOIN users u ON u.id = rp.generated_by
    WHERE rp.generated_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % reports.generated_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM activities a LEFT JOIN users u ON u.id = a.created_by
    WHERE a.created_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % activities.created_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM requests rq LEFT JOIN users u ON u.id = rq.created_by
    WHERE rq.created_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % requests.created_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM request_status_history h LEFT JOIN users u ON u.id = h.changed_by
    WHERE h.changed_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % request_status_history.changed_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM media_publications m LEFT JOIN users u ON u.id = m.created_by
    WHERE m.created_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % media_publications.created_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM media_publication_status_history h LEFT JOIN users u ON u.id = h.changed_by
    WHERE h.changed_by IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % media_publication_status_history.changed_by orphelins', n; END IF;

  SELECT count(*) INTO n FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
    WHERE a.user_id IS NOT NULL AND u.id IS NULL;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % audit_logs.user_id orphelins', n; END IF;

  IF to_regclass('public.partner_promotions') IS NOT NULL THEN
    SELECT count(*) INTO n FROM partner_promotions p LEFT JOIN users u ON u.id = p.created_by
      WHERE p.created_by IS NOT NULL AND u.id IS NULL;
    IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % partner_promotions.created_by orphelins', n; END IF;

    SELECT count(*) INTO n FROM partner_promotions p LEFT JOIN users u ON u.id = p.published_by
      WHERE p.published_by IS NOT NULL AND u.id IS NULL;
    IF n > 0 THEN RAISE EXCEPTION 'LOT3 0013: % partner_promotions.published_by orphelins', n; END IF;
  END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_roles_region_id_idx" ON "user_roles" ("region_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_roles_drena_id_idx" ON "user_roles" ("drena_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_roles_ddena_id_idx" ON "user_roles" ("ddena_id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_region_id_regions_id_fk"
    FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_drena_id_drena_id_fk"
    FOREIGN KEY ("drena_id") REFERENCES "public"."drena"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_ddena_id_ddena_id_fk"
    FOREIGN KEY ("ddena_id") REFERENCES "public"."ddena"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_establishment_id_establishments_id_fk"
    FOREIGN KEY ("establishment_id") REFERENCES "public"."establishments"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_users_id_fk"
    FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_establishment_id_establishments_id_fk"
    FOREIGN KEY ("establishment_id") REFERENCES "public"."establishments"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_drena_id_drena_id_fk"
    FOREIGN KEY ("drena_id") REFERENCES "public"."drena"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_region_id_regions_id_fk"
    FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_drena_id_drena_id_fk"
    FOREIGN KEY ("drena_id") REFERENCES "public"."drena"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_establishment_id_establishments_id_fk"
    FOREIGN KEY ("establishment_id") REFERENCES "public"."establishments"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "reports" ADD CONSTRAINT "reports_generated_by_users_id_fk"
    FOREIGN KEY ("generated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "activities" ADD CONSTRAINT "activities_created_by_users_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "requests" ADD CONSTRAINT "requests_created_by_users_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "request_status_history" ADD CONSTRAINT "request_status_history_changed_by_users_id_fk"
    FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "media_publications" ADD CONSTRAINT "media_publications_created_by_users_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "media_publication_status_history" ADD CONSTRAINT "media_publication_status_history_changed_by_users_id_fk"
    FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk"
    FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_promotions" ADD CONSTRAINT "partner_promotions_created_by_users_id_fk"
    FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "partner_promotions" ADD CONSTRAINT "partner_promotions_published_by_users_id_fk"
    FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
