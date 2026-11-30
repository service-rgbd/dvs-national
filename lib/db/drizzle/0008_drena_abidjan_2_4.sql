INSERT INTO "drena" ("region_id", "code", "name")
SELECT r."id", v."code", v."name"
FROM "regions" r
CROSS JOIN (
  VALUES
    ('DREN_ABIDJAN_2', 'DREN Abidjan 2'),
    ('DREN_ABIDJAN_3', 'DREN Abidjan 3'),
    ('DREN_ABIDJAN_4', 'DREN Abidjan 4')
) AS v("code", "name")
WHERE r."code" = 'ABIDJAN'
  AND NOT EXISTS (
    SELECT 1
    FROM "drena" d
    WHERE d."region_id" = r."id"
      AND d."code" = v."code"
  );
