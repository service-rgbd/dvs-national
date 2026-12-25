-- Retour arrière 0011.
-- DANGER : DROP TABLE détruit les campagnes partenaires.
-- N'exécuter que si 0011 vient de CRÉER la table sur une base où elle
-- n'existait pas, et après sauvegarde. Si 0006 avait déjà été appliqué
-- hors journal, NE PAS exécuter ce down.

DROP INDEX IF EXISTS "partner_promotions_ends_at_idx";
DROP INDEX IF EXISTS "partner_promotions_starts_at_idx";
DROP INDEX IF EXISTS "partner_promotions_placement_idx";
DROP INDEX IF EXISTS "partner_promotions_status_idx";
DROP TABLE IF EXISTS "partner_promotions";
