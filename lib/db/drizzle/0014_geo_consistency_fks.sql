-- Cohérence géographique additive via FK composites.
-- N'applique rien si le préflight de rattachement n'est pas vide.
-- Les UUID existants sont conservés. Pas d'unicité sur establishment_code.
-- Les liens department_id / ddena_id restent en préflight seulement :
-- leurs FK simples sont ON DELETE SET NULL ; une FK composite RESTRICT
-- changerait ce comportement, et SET NULL composite annulerait region_id.

DO $$
DECLARE
  n integer;
BEGIN
  SELECT count(*) INTO n FROM establishments e JOIN drena d ON d.id = e.drena_id WHERE e.region_id <> d.region_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % établissements région ≠ DRENA', n; END IF;

  SELECT count(*) INTO n FROM establishments e JOIN localities l ON l.id = e.locality_id WHERE e.region_id <> l.region_id OR e.drena_id <> l.drena_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % établissements incohérents avec leur localité', n; END IF;

  SELECT count(*) INTO n FROM establishments e JOIN departments dep ON dep.id = e.department_id
    WHERE e.department_id IS NOT NULL AND e.region_id <> dep.region_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % établissements département hors région', n; END IF;

  SELECT count(*) INTO n FROM establishments e JOIN ddena dd ON dd.id = e.ddena_id
    WHERE e.ddena_id IS NOT NULL AND (e.region_id <> dd.region_id OR (dd.drena_id IS NOT NULL AND e.drena_id <> dd.drena_id));
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % établissements DDENA incohérents', n; END IF;

  SELECT count(*) INTO n FROM localities l JOIN drena d ON d.id = l.drena_id WHERE l.region_id <> d.region_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % localités région ≠ DRENA', n; END IF;

  SELECT count(*) INTO n FROM localities l JOIN departments dep ON dep.id = l.department_id
    WHERE l.department_id IS NOT NULL AND l.region_id <> dep.region_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % localités département hors région', n; END IF;

  SELECT count(*) INTO n FROM ddena dd JOIN drena d ON d.id = dd.drena_id
    WHERE dd.drena_id IS NOT NULL AND dd.region_id <> d.region_id;
  IF n > 0 THEN RAISE EXCEPTION 'LOT3 0014: % DDENA région ≠ DRENA', n; END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "drena_id_region_uidx" ON "drena" ("id", "region_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "localities_id_region_drena_uidx" ON "localities" ("id", "region_id", "drena_id");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "establishments" ADD CONSTRAINT "establishments_drena_region_fk"
    FOREIGN KEY ("drena_id", "region_id") REFERENCES "public"."drena"("id", "region_id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "establishments" ADD CONSTRAINT "establishments_locality_geo_fk"
    FOREIGN KEY ("locality_id", "region_id", "drena_id") REFERENCES "public"."localities"("id", "region_id", "drena_id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "localities" ADD CONSTRAINT "localities_drena_region_fk"
    FOREIGN KEY ("drena_id", "region_id") REFERENCES "public"."drena"("id", "region_id")
    ON DELETE restrict ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
