import type { ActivitySummary } from '@workspace/api-client-react';

import {
  ACTIVITY_RUBRICS,
  ACTIVITY_RUBRIC_SHORT,
  activityIncludesRubric,
  parseActivityRubrics,
} from '@/config/activity-rubrics';

export type ActivityPeriodFilter = 'all' | 'today' | 'week' | 'month' | 'year';
export type ActivitySortKey = 'date-desc' | 'date-asc' | 'name-asc' | 'name-desc' | 'type';

export const OTHER_ACTIVITY_TYPE = 'Autres';

export function activityTypeShort(type: string): string {
  const rubrics = parseActivityRubrics(type);
  if (rubrics.length === 0) return type;
  if (rubrics.length === 1) {
    const single = rubrics[0];
    return ACTIVITY_RUBRIC_SHORT[single as keyof typeof ACTIVITY_RUBRIC_SHORT] ?? single;
  }
  return `${rubrics.length} rubriques`;
}

export function countActivitiesByCatalog(activities: ActivitySummary[]): { type: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const rubric of ACTIVITY_RUBRICS) counts.set(rubric, 0);

  let other = 0;
  for (const activity of activities) {
    const rubrics = parseActivityRubrics(activity.type);
    const known = rubrics.filter((item) => ACTIVITY_RUBRICS.includes(item as (typeof ACTIVITY_RUBRICS)[number]));
    if (known.length === 0) {
      other += 1;
      continue;
    }
    for (const rubric of known) {
      counts.set(rubric, (counts.get(rubric) ?? 0) + 1);
    }
  }

  const catalog = ACTIVITY_RUBRICS.map((type) => ({ type, count: counts.get(type) ?? 0 }));
  return other > 0 ? [...catalog, { type: OTHER_ACTIVITY_TYPE, count: other }] : catalog;
}

export function groupActivitiesByType(activities: ActivitySummary[]): { type: string; items: ActivitySummary[] }[] {
  const buckets = new Map<string, ActivitySummary[]>();
  for (const rubric of ACTIVITY_RUBRICS) buckets.set(rubric, []);
  buckets.set(OTHER_ACTIVITY_TYPE, []);

  for (const activity of activities) {
    const rubrics = parseActivityRubrics(activity.type);
    const known = rubrics.filter((item) => ACTIVITY_RUBRICS.includes(item as (typeof ACTIVITY_RUBRICS)[number]));
    if (known.length === 0) {
      buckets.get(OTHER_ACTIVITY_TYPE)?.push(activity);
      continue;
    }
    for (const rubric of known) {
      buckets.get(rubric)?.push(activity);
    }
  }

  return [...buckets.entries()]
    .filter(([, items]) => items.length > 0)
    .map(([type, items]) => ({ type, items }));
}

function activityDate(activity: ActivitySummary): Date {
  return new Date(activity.scheduledAt ?? activity.createdAt);
}

/** Même borne que l’API : mois UTC de scheduledAt. Sans date prévue, l’activité est hors filtre. */
export function activityMatchesMonth(
  activity: ActivitySummary,
  month: 'all' | 'current' | 'next',
  now = new Date(),
): boolean {
  if (month === 'all') return true;
  if (!activity.scheduledAt) return false;
  const date = new Date(activity.scheduledAt);
  if (Number.isNaN(date.getTime())) return false;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + (month === 'next' ? 1 : 0), 1));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const time = date.getTime();
  return time >= start.getTime() && time < end.getTime();
}

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

function matchesPeriod(value: Date, period: ActivityPeriodFilter, now: Date): boolean {
  if (period === 'all') return true;
  const day = startOfDay(now);
  if (period === 'today') return value >= day;
  if (period === 'week') {
    const week = new Date(day);
    week.setDate(day.getDate() - 6);
    return value >= week;
  }
  if (period === 'month') {
    return value.getFullYear() === now.getFullYear() && value.getMonth() === now.getMonth();
  }
  return value.getFullYear() === now.getFullYear();
}

function searchableText(activity: ActivitySummary): string {
  return [
    activity.title,
    activity.type,
    activity.location,
    activity.establishmentName,
    activity.description,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('fr-FR');
}

export function filterAndSortActivities(
  activities: ActivitySummary[],
  input: {
    query: string;
    type: string;
    period: ActivityPeriodFilter;
    sort: ActivitySortKey;
  },
): ActivitySummary[] {
  const tokens = input.query
    .trim()
    .toLocaleLowerCase('fr-FR')
    .split(/\s+/)
    .filter(Boolean);
  const now = new Date();

  const filtered = activities.filter((activity) => {
    if (input.type && input.type !== OTHER_ACTIVITY_TYPE) {
      if (!activityIncludesRubric(activity.type, input.type)) return false;
    }
    if (input.type === OTHER_ACTIVITY_TYPE) {
      const rubrics = parseActivityRubrics(activity.type);
      const known = rubrics.some((item) =>
        ACTIVITY_RUBRICS.includes(item as (typeof ACTIVITY_RUBRICS)[number]),
      );
      if (known) return false;
    }
    if (!matchesPeriod(activityDate(activity), input.period, now)) return false;
    if (tokens.length === 0) return true;
    const haystack = searchableText(activity);
    return tokens.every((token) => haystack.includes(token));
  });

  return filtered.sort((left, right) => {
    if (input.sort === 'name-asc') {
      return left.title.localeCompare(right.title, 'fr', { sensitivity: 'base' });
    }
    if (input.sort === 'name-desc') {
      return right.title.localeCompare(left.title, 'fr', { sensitivity: 'base' });
    }
    if (input.sort === 'type') {
      const byType = left.type.localeCompare(right.type, 'fr', { sensitivity: 'base' });
      if (byType !== 0) return byType;
      return left.title.localeCompare(right.title, 'fr', { sensitivity: 'base' });
    }
    const delta = activityDate(left).getTime() - activityDate(right).getTime();
    return input.sort === 'date-asc' ? delta : -delta;
  });
}