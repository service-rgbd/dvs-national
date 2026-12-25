-- PNIGVS — préflight d'intégrité NON DESTRUCTIF
-- Lecture seule. Aucun UPDATE / DELETE / ALTER.
-- Les codes établissement sont des chaînes : les zéros initiaux sont significatifs.
-- Un code répété n'est PAS une erreur (ex. 000218).

-- 1. Inventaire journal / tables critiques
SELECT 'schema.partner_promotions_present' AS check_id,
       CASE WHEN to_regclass('public.partner_promotions') IS NULL THEN 1 ELSE 0 END AS finding_count,
       '1 = table absente (installation journal sans 0006)' AS detail;

SELECT 'schema.documents.category_missing' AS check_id,
       CASE WHEN EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'documents' AND column_name = 'category'
       ) THEN 0 ELSE 1 END AS finding_count,
       'colonne documents.category absente du journal 0000-0010' AS detail;

SELECT 'schema.documents.file_name_missing' AS check_id,
       CASE WHEN EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'documents' AND column_name = 'file_name'
       ) THEN 0 ELSE 1 END AS finding_count,
       'colonne documents.file_name absente du journal 0000-0010' AS detail;

SELECT 'schema.documents.is_public_missing' AS check_id,
       CASE WHEN EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'documents' AND column_name = 'is_public'
       ) THEN 0 ELSE 1 END AS finding_count,
       'colonne documents.is_public absente du journal 0000-0010' AS detail;

SELECT 'schema.activities.type_not_text' AS check_id,
       CASE WHEN EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'activities'
           AND column_name = 'type' AND data_type = 'text'
       ) THEN 0 ELSE 1 END AS finding_count,
       'journal 0000 activities.type varchar(64) vs schema Drizzle text' AS detail;

-- 2. Orphelins de références non contraintes
SELECT 'orphan.user_roles.region_id' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
LEFT JOIN regions r ON r.id = ur.region_id
WHERE ur.region_id IS NOT NULL AND r.id IS NULL;

SELECT 'orphan.user_roles.drena_id' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
LEFT JOIN drena d ON d.id = ur.drena_id
WHERE ur.drena_id IS NOT NULL AND d.id IS NULL;

SELECT 'orphan.user_roles.ddena_id' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
LEFT JOIN ddena d ON d.id = ur.ddena_id
WHERE ur.ddena_id IS NOT NULL AND d.id IS NULL;

SELECT 'orphan.user_roles.establishment_id' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
LEFT JOIN establishments e ON e.id = ur.establishment_id
WHERE ur.establishment_id IS NOT NULL AND e.id IS NULL;

SELECT 'orphan.documents.uploaded_by' AS check_id, count(*)::int AS finding_count
FROM documents d
LEFT JOIN users u ON u.id = d.uploaded_by
WHERE d.uploaded_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.documents.establishment_id' AS check_id, count(*)::int AS finding_count
FROM documents d
LEFT JOIN establishments e ON e.id = d.establishment_id
WHERE d.establishment_id IS NOT NULL AND e.id IS NULL;

SELECT 'orphan.documents.drena_id' AS check_id, count(*)::int AS finding_count
FROM documents d
LEFT JOIN drena r ON r.id = d.drena_id
WHERE d.drena_id IS NOT NULL AND r.id IS NULL;

SELECT 'orphan.reports.region_id' AS check_id, count(*)::int AS finding_count
FROM reports rp
LEFT JOIN regions r ON r.id = rp.region_id
WHERE rp.region_id IS NOT NULL AND r.id IS NULL;

SELECT 'orphan.reports.drena_id' AS check_id, count(*)::int AS finding_count
FROM reports rp
LEFT JOIN drena d ON d.id = rp.drena_id
WHERE rp.drena_id IS NOT NULL AND d.id IS NULL;

SELECT 'orphan.reports.establishment_id' AS check_id, count(*)::int AS finding_count
FROM reports rp
LEFT JOIN establishments e ON e.id = rp.establishment_id
WHERE rp.establishment_id IS NOT NULL AND e.id IS NULL;

SELECT 'orphan.reports.generated_by' AS check_id, count(*)::int AS finding_count
FROM reports rp
LEFT JOIN users u ON u.id = rp.generated_by
WHERE rp.generated_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.activities.created_by' AS check_id, count(*)::int AS finding_count
FROM activities a
LEFT JOIN users u ON u.id = a.created_by
WHERE a.created_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.requests.created_by' AS check_id, count(*)::int AS finding_count
FROM requests rq
LEFT JOIN users u ON u.id = rq.created_by
WHERE rq.created_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.request_status_history.changed_by' AS check_id, count(*)::int AS finding_count
FROM request_status_history h
LEFT JOIN users u ON u.id = h.changed_by
WHERE h.changed_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.media_publications.created_by' AS check_id, count(*)::int AS finding_count
FROM media_publications m
LEFT JOIN users u ON u.id = m.created_by
WHERE m.created_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.media_publication_status_history.changed_by' AS check_id, count(*)::int AS finding_count
FROM media_publication_status_history h
LEFT JOIN users u ON u.id = h.changed_by
WHERE h.changed_by IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.audit_logs.user_id' AS check_id, count(*)::int AS finding_count
FROM audit_logs a
LEFT JOIN users u ON u.id = a.user_id
WHERE a.user_id IS NOT NULL AND u.id IS NULL;

SELECT 'orphan.partner_promotions.created_by' AS check_id,
       CASE WHEN to_regclass('public.partner_promotions') IS NULL THEN NULL
            ELSE (SELECT count(*)::int FROM partner_promotions p LEFT JOIN users u ON u.id = p.created_by
                  WHERE p.created_by IS NOT NULL AND u.id IS NULL)
       END AS finding_count;

SELECT 'orphan.partner_promotions.published_by' AS check_id,
       CASE WHEN to_regclass('public.partner_promotions') IS NULL THEN NULL
            ELSE (SELECT count(*)::int FROM partner_promotions p LEFT JOIN users u ON u.id = p.published_by
                  WHERE p.published_by IS NOT NULL AND u.id IS NULL)
       END AS finding_count;

-- 3. Rattachements géographiques incohérents (FK simples déjà présentes)
SELECT 'mismatch.establishments.region_vs_drena' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN drena d ON d.id = e.drena_id
WHERE e.region_id <> d.region_id;

SELECT 'mismatch.establishments.region_vs_locality' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN localities l ON l.id = e.locality_id
WHERE e.region_id <> l.region_id;

SELECT 'mismatch.establishments.drena_vs_locality' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN localities l ON l.id = e.locality_id
WHERE e.drena_id <> l.drena_id;

SELECT 'mismatch.establishments.region_vs_department' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN departments dep ON dep.id = e.department_id
WHERE e.department_id IS NOT NULL AND e.region_id <> dep.region_id;

SELECT 'mismatch.establishments.region_vs_ddena' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN ddena dd ON dd.id = e.ddena_id
WHERE e.ddena_id IS NOT NULL AND e.region_id <> dd.region_id;

SELECT 'mismatch.establishments.drena_vs_ddena' AS check_id, count(*)::int AS finding_count
FROM establishments e
JOIN ddena dd ON dd.id = e.ddena_id
WHERE e.ddena_id IS NOT NULL AND dd.drena_id IS NOT NULL AND e.drena_id <> dd.drena_id;

SELECT 'mismatch.localities.region_vs_drena' AS check_id, count(*)::int AS finding_count
FROM localities l
JOIN drena d ON d.id = l.drena_id
WHERE l.region_id <> d.region_id;

SELECT 'mismatch.localities.region_vs_department' AS check_id, count(*)::int AS finding_count
FROM localities l
JOIN departments dep ON dep.id = l.department_id
WHERE l.department_id IS NOT NULL AND l.region_id <> dep.region_id;

SELECT 'mismatch.ddena.region_vs_drena' AS check_id, count(*)::int AS finding_count
FROM ddena dd
JOIN drena d ON d.id = dd.drena_id
WHERE dd.drena_id IS NOT NULL AND dd.region_id <> d.region_id;

SELECT 'mismatch.user_roles.drena_vs_establishment' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
JOIN establishments e ON e.id = ur.establishment_id
WHERE ur.drena_id IS NOT NULL AND ur.establishment_id IS NOT NULL AND ur.drena_id <> e.drena_id;

SELECT 'mismatch.user_roles.region_vs_drena' AS check_id, count(*)::int AS finding_count
FROM user_roles ur
JOIN drena d ON d.id = ur.drena_id
WHERE ur.region_id IS NOT NULL AND ur.drena_id IS NOT NULL AND ur.region_id <> d.region_id;

SELECT 'mismatch.documents.drena_vs_establishment' AS check_id, count(*)::int AS finding_count
FROM documents doc
JOIN establishments e ON e.id = doc.establishment_id
WHERE doc.drena_id IS NOT NULL AND doc.establishment_id IS NOT NULL AND doc.drena_id <> e.drena_id;

SELECT 'mismatch.school_registrations.drena_vs_establishment' AS check_id, count(*)::int AS finding_count
FROM school_registrations sr
JOIN establishments e ON e.id = sr.establishment_id
WHERE sr.establishment_id IS NOT NULL AND sr.drena_id <> e.drena_id;

-- 4. Codes établissement : chaînes, zéros, doublons (informatif, pas une erreur)
SELECT 'info.establishments.code_length_not_6' AS check_id, count(*)::int AS finding_count
FROM establishments
WHERE char_length(establishment_code) <> 6;

SELECT 'info.establishments.code_not_digits' AS check_id, count(*)::int AS finding_count
FROM establishments
WHERE establishment_code !~ '^[0-9]+$';

SELECT 'info.establishments.leading_zero_codes' AS check_id, count(*)::int AS finding_count
FROM establishments
WHERE establishment_code LIKE '0%';

SELECT 'info.establishments.duplicate_codes' AS check_id, count(*)::int AS finding_count
FROM (
  SELECT establishment_code
  FROM establishments
  GROUP BY establishment_code
  HAVING count(*) > 1
) d;

SELECT establishment_code,
       count(*)::int AS occurrences,
       min(char_length(establishment_code)) AS stored_length
FROM establishments
GROUP BY establishment_code
HAVING count(*) > 1
ORDER BY establishment_code;

-- 5. Documents : file_name NULL si la colonne existe déjà
SELECT 'documents.file_name_null' AS check_id,
       CASE WHEN NOT EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'documents' AND column_name = 'file_name'
       ) THEN NULL
       ELSE (SELECT count(*)::int FROM documents WHERE file_name IS NULL)
       END AS finding_count;
