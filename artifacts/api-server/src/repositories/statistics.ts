import { and, count, eq, gte, lt, max, or, sql } from "drizzle-orm";

import { activities, db, drena, establishments, regions, requests, schoolRegistrations } from "@workspace/db";

import type { AuthenticatedUser } from "./auth";
import { recentUtcMonths, fillSubmissionMonths } from "../lib/statistics-months";
import { submittedActivityCondition } from "./activities";
import { getAppDashboard, type DashboardKpis } from "./dashboard";
import {
  establishmentScopeCondition,
  getUserScope,
  type UserScope,
} from "./user-scope";

export type BreakdownItem = {
  key: string;
  label: string;
  count: number;
};

export type ActivityParticipation = {
  establishmentsWithActivity: number;
  establishmentsActive: number;
  percentage: number;
};

export type AppStatisticsAnalytics = {
  scopeLabel: string;
  generatedAt: string;
  byDrena: { id: string; name: string; regionName: string; establishmentsActive: number; participating: number; activities: number }[];
  monthlySubmissions: { month: string; count: number }[];
};

export type AppStatistics = {
  kpis: DashboardKpis;
  participation: ActivityParticipation;
  requestsByStatus: BreakdownItem[];
  activitiesByType: BreakdownItem[];
  analytics?: AppStatisticsAnalytics;
};

export type PublicDrenaStatistic = {
  id: string;
  name: string;
  establishmentsActive: number;
  schoolRegistrations: number;
};

export type PublicStatistics = {
  establishments: number;
  establishmentsActive: number;
  establishmentsWithAdministrativeData: number;
  updatedAt: Date;
  byDrena: PublicDrenaStatistic[];
};

const REQUEST_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  submitted: "Soumise",
  under_review: "En analyse",
  forwarded: "Transmise DVS",
  approved: "Validée",
  rejected: "Refusée",
  cancelled: "Annulée",
  archived: "Archivée",
  returned_for_correction: "Renvoyée pour correction",
};

async function countRequestsByStatus(scope: UserScope): Promise<BreakdownItem[]> {
  const establishmentCondition = establishmentScopeCondition(scope);

  const baseQuery = db
    .select({
      status: requests.status,
      total: count(),
    })
    .from(requests)
    .innerJoin(establishments, eq(requests.establishmentId, establishments.id))
    .groupBy(requests.status);

  const rows = establishmentCondition
    ? await baseQuery.where(establishmentCondition)
    : await baseQuery;

  return rows.map((row) => ({
    key: row.status,
    label: REQUEST_STATUS_LABELS[row.status] ?? row.status,
    count: Number(row.total),
  }));
}

async function countActivitiesByType(scope: UserScope): Promise<BreakdownItem[]> {
  const condition = establishmentScopeCondition(scope);
  const visibility = submittedActivityCondition(scope);
  const filters = [condition, visibility].filter((item): item is NonNullable<typeof item> => Boolean(item));
  const whereClause = filters.length > 0 ? and(...filters) : undefined;

  const baseQuery = db
    .select({
      type: activities.type,
      total: count(),
    })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .groupBy(activities.type);

  const rows = whereClause ? await baseQuery.where(whereClause) : await baseQuery;

  return rows.map((row) => ({
    key: row.type,
    label: row.type,
    count: Number(row.total),
  }));
}

async function countParticipation(scope: UserScope): Promise<ActivityParticipation> {
  const condition = establishmentScopeCondition(scope);
  const active = eq(establishments.status, "active");
  const whereActive = condition ? and(condition, active) : active;

  const [activeRow] = await db.select({ total: count() }).from(establishments).where(whereActive);

  const visibility = submittedActivityCondition(scope);
  const withActivityWhere = visibility ? and(whereActive, visibility) : whereActive;
  const [withActivityRow] = await db
    .select({
      total: sql<string>`count(distinct ${establishments.id})`,
    })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .where(withActivityWhere);

  const establishmentsActive = Number(activeRow?.total ?? 0);
  const establishmentsWithActivity = Number(withActivityRow?.total ?? 0);
  const percentage =
    establishmentsActive === 0
      ? 0
      : Math.round((establishmentsWithActivity / establishmentsActive) * 1000) / 10;

  return { establishmentsWithActivity, establishmentsActive, percentage };
}

/** Agrégats sans détail individuel, calculés sur le même périmètre que les KPI. */
export async function countInternalAnalytics(scope: UserScope): Promise<AppStatisticsAnalytics> {
  const now = new Date();
  const range = recentUtcMonths(now);
  const condition = establishmentScopeCondition(scope);
  const visibility = submittedActivityCondition(scope);

  const territorialBase = db.select({
    id: drena.id,
    name: drena.name,
    regionName: regions.name,
    establishmentsActive: sql<string>`count(distinct ${establishments.id}) filter (where ${establishments.status} = 'active')`,
    participating: sql<string>`count(distinct ${establishments.id}) filter (where ${establishments.status} = 'active' and ${activities.id} is not null)`,
    activities: count(activities.id),
  }).from(establishments)
    .innerJoin(drena, eq(establishments.drenaId, drena.id))
    .innerJoin(regions, eq(drena.regionId, regions.id))
    .leftJoin(activities, and(eq(activities.establishmentId, establishments.id), visibility))
    .where(condition)
    .groupBy(drena.id, drena.name, regions.name);

  // Date de soumission effective (pas la date prévue de sortie), en UTC / Côte d’Ivoire.
  const bucket = sql<string>`to_char(${activities.submittedAt} at time zone 'UTC', 'YYYY-MM')`;
  const monthlyBase = db.select({ month: bucket, count: count() })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .where(and(condition, visibility, gte(activities.submittedAt, range.start), lt(activities.submittedAt, range.end)))
    .groupBy(bucket);

  const [territories, months] = await Promise.all([territorialBase, monthlyBase]);
  return {
    scopeLabel: scope.scopeLabel,
    generatedAt: now.toISOString(),
    byDrena: territories.map(row => ({
      id: row.id, name: row.name, regionName: row.regionName,
      establishmentsActive: Number(row.establishmentsActive),
      participating: Number(row.participating), activities: Number(row.activities),
    })),
    monthlySubmissions: fillSubmissionMonths(range.months, months.map(row=>({month:row.month,count:Number(row.count)}))),
  };
}

export async function getAppStatistics(user: AuthenticatedUser, includeAnalytics = false): Promise<AppStatistics> {
  const dashboard = await getAppDashboard(user);
  const scope = dashboard.profile;

  const [requestsByStatus, activitiesByType, participation, analytics] = await Promise.all([
    countRequestsByStatus(scope),
    countActivitiesByType(scope),
    countParticipation(scope),
    includeAnalytics ? countInternalAnalytics(scope) : Promise.resolve(undefined),
  ]);

  return {
    kpis: dashboard.kpis,
    participation,
    requestsByStatus,
    activitiesByType,
    ...(analytics ? { analytics } : {}),
  };
}

export async function getPublicStatistics(): Promise<PublicStatistics> {
  const [totalRow] = await db.select({ total: count() }).from(establishments);
  const [activeRow] = await db
    .select({ total: count() })
    .from(establishments)
    .where(eq(establishments.status, "active"));

  const [adminRow] = await db
    .select({ total: count() })
    .from(establishments)
    .where(
      or(
        sql`nullif(trim(${establishments.email}), '') is not null`,
        sql`nullif(trim(${establishments.contacts}), '') is not null`,
      ),
    );
  const [freshnessRow] = await db.select({ latest: max(establishments.updatedAt) }).from(establishments);

  const drenaRows = await db
    .select({
      id: drena.id,
      name: drena.name,
      establishmentsActive: count(establishments.id),
    })
    .from(drena)
    .leftJoin(
      establishments,
      and(eq(establishments.drenaId, drena.id), eq(establishments.status, "active")),
    )
    .groupBy(drena.id, drena.name)
    .orderBy(drena.name);

  let registrationCounts: { drenaId: string; total: number }[] = [];
  try {
    const rows = await db
      .select({
        drenaId: schoolRegistrations.drenaId,
        total: count(),
      })
      .from(schoolRegistrations)
      .groupBy(schoolRegistrations.drenaId);
    registrationCounts = rows.map((row) => ({ drenaId: row.drenaId, total: Number(row.total) }));
  } catch {
    registrationCounts = [];
  }

  const registrationsByDrena = new Map(registrationCounts.map((row) => [row.drenaId, row.total]));

  return {
    establishments: Number(totalRow?.total ?? 0),
    establishmentsActive: Number(activeRow?.total ?? 0),
    establishmentsWithAdministrativeData: Number(adminRow?.total ?? 0),
    updatedAt: freshnessRow?.latest ?? new Date(),
    byDrena: drenaRows.map((row) => ({
      id: row.id,
      name: row.name,
      establishmentsActive: Number(row.establishmentsActive ?? 0),
      schoolRegistrations: registrationsByDrena.get(row.id) ?? 0,
    })),
  };
}

export async function getStatisticsSnapshot(user: AuthenticatedUser) {
  const stats = await getAppStatistics(user);
  const profile = await getUserScope(user);

  return {
    generatedAt: new Date().toISOString(),
    scope: profile.scopeLabel,
    primaryRole: profile.primaryRoleLabel,
    kpis: stats.kpis,
    participation: stats.participation,
    requestsByStatus: stats.requestsByStatus,
    activitiesByType: stats.activitiesByType,
  };
}