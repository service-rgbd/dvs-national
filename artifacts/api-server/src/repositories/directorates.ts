import { asc, count, eq } from "drizzle-orm";

import { db, drena, establishments, regions } from "@workspace/db";

export type PublicDrenaItem = {
  id: string;
  code: string;
  name: string;
  regionId: string;
  regionName: string;
  establishmentsActive: number;
};

export async function listPublicDrena(): Promise<PublicDrenaItem[]> {
  const rows = await db
    .select({
      id: drena.id,
      code: drena.code,
      name: drena.name,
      regionId: regions.id,
      regionName: regions.name,
    })
    .from(drena)
    .innerJoin(regions, eq(drena.regionId, regions.id))
    .orderBy(asc(drena.name));

  const counts = await db
    .select({
      drenaId: establishments.drenaId,
      total: count(),
    })
    .from(establishments)
    .where(eq(establishments.status, "active"))
    .groupBy(establishments.drenaId);

  const countById = new Map(counts.map((row) => [row.drenaId, Number(row.total)]));

  return rows
    .map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      regionId: row.regionId,
      regionName: row.regionName,
      establishmentsActive: countById.get(row.id) ?? 0,
    }))
    .sort((left, right) => {
      const region = left.regionName.localeCompare(right.regionName, 'fr');
      if (region !== 0) return region;
      const leftNumber = Number(left.name.match(/(\d+)\s*$/)?.[1] ?? Number.POSITIVE_INFINITY);
      const rightNumber = Number(right.name.match(/(\d+)\s*$/)?.[1] ?? Number.POSITIVE_INFINITY);
      if (leftNumber !== rightNumber) return leftNumber - rightNumber;
      return left.name.localeCompare(right.name, 'fr');
    });
}
