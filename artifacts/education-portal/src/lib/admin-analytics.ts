import type { EstablishmentSummary } from '@workspace/api-client-react';

export type CycleKind = 'college' | 'primaire' | 'autre';

export type DrenZoneRow = {
  key: string;
  region: string;
  drena: string;
  total: number;
  college: number;
  primaire: number;
};

function cycleText(item: EstablishmentSummary): string {
  return `${item.authorizedCycle ?? ''} ${item.recognizedCycle ?? ''} ${item.teachingOrder ?? ''}`.toLowerCase();
}

export function classifyCycle(item: EstablishmentSummary): CycleKind {
  const text = cycleText(item);
  if (/cycle\s*2|\b2\b|second|coll[eè]ge|lyc/.test(text)) return 'college';
  if (/cycle\s*1|\b1\b|prim/.test(text)) return 'primaire';
  return 'autre';
}

export function groupEstablishmentsByDren(items: EstablishmentSummary[]): DrenZoneRow[] {
  const map = new Map<string, DrenZoneRow>();

  for (const item of items) {
    const key = item.drena.id || item.drena.name;
    const current = map.get(key) ?? {
      key,
      region: item.region.name || 'Zone non renseignée',
      drena: item.drena.name || 'DREN non renseignée',
      total: 0,
      college: 0,
      primaire: 0,
    };
    current.total += 1;
    const cycle = classifyCycle(item);
    if (cycle === 'college') current.college += 1;
    if (cycle === 'primaire') current.primaire += 1;
    map.set(key, current);
  }

  return [...map.values()].sort((a, b) => b.total - a.total || a.region.localeCompare(b.region, 'fr'));
}

export function uniqueRegions(rows: DrenZoneRow[]): string[] {
  return [...new Set(rows.map((row) => row.region))].sort((a, b) => a.localeCompare(b, 'fr'));
}

export function countByCycle(items: EstablishmentSummary[]): { name: string; value: number }[] {
  const counts = { college: 0, primaire: 0, autre: 0 };
  for (const item of items) {
    counts[classifyCycle(item)] += 1;
  }
  return [
    { name: 'Collèges', value: counts.college },
    { name: 'Primaire', value: counts.primaire },
    { name: 'Autres', value: counts.autre },
  ].filter((item) => item.value > 0);
}
