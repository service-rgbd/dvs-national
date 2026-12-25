import { listEstablishments, listAuthorizedPublicActivities } from '@workspace/api-client-react';

type Geo = { id: string; name: string };
export type DirectoryEntry = { id: string; status: string; drena?: Geo | null; region?: Geo | null };
export type PublishedActivity = { id: string; establishmentId: string; type: string };
export type TerritoryRow = { id: string; name: string; total: number; active: number; activities: number | null };
export type Observatory = {
  establishments: number;
  active: number;
  activities: number | null;
  schoolsWithActivities: number | null;
  regions: TerritoryRow[];
  drena: TerritoryRow[];
  activityTypes: { label: string; count: number }[];
  unmatchedActivities: number | null;
  readAt: string;
};
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
type Page<T> = { data: T[]; pagination: { page: number; total: number; totalPages: number } };

/** Do not present incomplete pages as national totals. No raw directory/contacts in query cache. */
export async function collectPublicPages<T, U extends { id: string }>(
  fetchPage: (page: number) => Promise<Page<T>>,
  project: (row: T) => U,
): Promise<U[]> {
  const first = await fetchPage(1);
  const { total, totalPages } = first.pagination;
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(totalPages) || totalPages < 1 || totalPages > MAX_PAGES) {
    throw new Error('Le volume du référentiel nécessite des agrégats serveur.');
  }
  const all = new Map<string, U>();
  const append = (page: Page<T>, expectedPage: number) => {
    if (page.pagination.page !== expectedPage || page.pagination.total !== total || page.pagination.totalPages !== totalPages) throw new Error('Référentiel actualisé pendant la consultation.');
    for (const row of page.data) {
      const item = project(row);
      if (!item.id || all.has(item.id)) throw new Error('Référentiel non stable ou doublon de pagination.');
      all.set(item.id, item);
    }
  };
  append(first, 1);
  for (let i = 2; i <= totalPages; i++) append(await fetchPage(i), i);
  if (all.size !== total) throw new Error('Couverture incomplète du référentiel.');
  return [...all.values()];
}

const UNKNOWN = { id: '__unknown__', name: 'Rattachement non renseigné' };
export function summarizePublicObservatory(directory: DirectoryEntry[], activities: PublishedActivity[] | null): Observatory {
  const byDrena = new Map<string, TerritoryRow>();
  const byRegion = new Map<string, TerritoryRow>();
  const schoolById = new Map<string, DirectoryEntry>();
  const types = new Map<string, number>();
  const participating = new Set<string>();
  const ensure = (map: Map<string, TerritoryRow>, geo?: Geo | null) => {
    const key = geo?.id && geo.name ? geo : UNKNOWN;
    let row = map.get(key.id);
    if (!row) {
      row = { id: key.id, name: key.name, total: 0, active: 0, activities: activities === null ? null : 0 };
      map.set(key.id, row);
    }
    return row;
  };
  for (const school of directory) {
    schoolById.set(school.id, school);
    for (const row of [ensure(byDrena, school.drena), ensure(byRegion, school.region)]) {
      row.total++;
      if (school.status === 'active') row.active++;
    }
  }
  let unmatched = 0;
  for (const activity of activities ?? []) {
    const label = activity.type?.trim() || 'Type non renseigné';
    types.set(label, (types.get(label) ?? 0) + 1);
    const school = schoolById.get(activity.establishmentId);
    if (!school) { unmatched++; continue; }
    participating.add(school.id);
    for (const row of [ensure(byDrena, school.drena), ensure(byRegion, school.region)]) {
      if (row.activities !== null) row.activities++;
    }
  }
  const order = (rows: Map<string, TerritoryRow>) => [...rows.values()].sort((a,b) => b.total - a.total || a.name.localeCompare(b.name,'fr'));
  return {
    establishments: directory.length,
    active: directory.filter(s => s.status === 'active').length,
    activities: activities?.length ?? null, schoolsWithActivities: activities === null ? null : participating.size,
    regions: order(byRegion), drena: order(byDrena),
    activityTypes: [...types].map(([label,count]) => ({label,count})).sort((a,b)=>b.count-a.count || a.label.localeCompare(b.label,'fr')),
    unmatchedActivities: activities === null ? null : unmatched, readAt: new Date().toISOString(),
  };
}

export async function loadPublicObservatory(signal?: AbortSignal): Promise<Observatory> {
  const directoryPromise = collectPublicPages(
    page => listEstablishments({page, pageSize:PAGE_SIZE, sort:'name', order:'asc'}, {signal}),
    row => ({id: row.id, status: row.status, drena: row.drena ? {id:row.drena.id,name:row.drena.name}:null, region: row.region ? {id:row.region.id,name:row.region.name}:null}),
  );
  const activityPromise = collectPublicPages(
    page => listAuthorizedPublicActivities({page,pageSize:PAGE_SIZE},{signal}),
    row => ({id:row.id, establishmentId:row.establishmentId,type:row.type}),
  ).catch(() => null);
  const [directory, activities] = await Promise.all([directoryPromise,activityPromise]);
  return summarizePublicObservatory(directory,activities);
}
