import { and, count, eq, max, or, sql } from "drizzle-orm";

import { activities, db, drena, establishments, requests, schoolRegistrations } from "@workspace/db";

import type { AuthenticatedUser } from "./auth";
import { getAppDashboard, type DashboardKpis } from "./dashboard";
import { getUserScope, isNationalRole, schoolHeadEstablishmentId, type UserScope } from "./user-scope";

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

export type AppStatistics = {
  kpis: DashboardKpis;
  participation: ActivityParticipation;
  requestsByStatus: BreakdownItem[];
  activitiesByType: BreakdownItem[];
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

function establishmentScopeCondition(scope: UserScope) {
  const ownEstablishmentId = schoolHeadEstablishmentId(scope);
  if (ownEstablishmentId) return eq(establishments.id, ownEstablishmentId);
  if (scope.establishmentId) return eq(establishments.id, scope.establishmentId);
  if (scope.drenaId) return eq(establishments.drenaId, scope.drenaId);
  if (scope.regionId) return eq(establishments.regionId, scope.regionId);
  return undefined;
}

function activityScopeCondition(scope: UserScope) {
  const ownEstablishmentId = schoolHeadEstablishmentId(scope);
  if (ownEstablishmentId) return eq(establishments.id, ownEstablishmentId);
  if (scope.establishmentId) return eq(establishments.id, scope.establishmentId);
  if (scope.drenaId) return eq(establishments.drenaId, scope.drenaId);
  if (scope.regionId) return eq(establishments.regionId, scope.regionId);
  if (isNationalRole(scope.roleCodes)) return undefined;
  return eq(establishments.id, "00000000-0000-0000-0000-000000000000");
}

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
  const condition = activityScopeCondition(scope);

  const baseQuery = db
    .select({
      type: activities.type,
      total: count(),
    })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .groupBy(activities.type);

  const rows = condition ? await baseQuery.where(condition) : await baseQuery;

  return rows.map((row) => ({
    key: row.type,
    label: row.type,
    count: Number(row.total),
  }));
}

async function countParticipation(scope: UserScope): Promise<ActivityParticipation> {
  const scopeCondition = establishmentScopeCondition(scope);
  const active = eq(establishments.status, "active");
  const whereActive = scopeCondition ? and(scopeCondition, active) : active;

  const [activeRow] = await db.select({ total: count() }).from(establishments).where(whereActive);

  const [withActivityRow] = await db
    .select({
      total: sql<string>`count(distinct ${establishments.id})`,
    })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .where(whereActive);

  const establishmentsActive = Number(activeRow?.total ?? 0);
  const establishmentsWithActivity = Number(withActivityRow?.total ?? 0);
  const percentage =
    establishmentsActive === 0
      ? 0
      : Math.round((establishmentsWithActivity / establishmentsActive) * 1000) / 10;

  return { establishmentsWithActivity, establishmentsActive, percentage };
}

export async function getAppStatistics(user: AuthenticatedUser): Promise<AppStatistics> {
  const dashboard = await getAppDashboard(user);
  const scope = await getUserScope(user);

  const [requestsByStatus, activitiesByType, participation] = await Promise.all([
    countRequestsByStatus(scope),
    countActivitiesByType(scope),
    countParticipation(scope),
  ]);

  return {
    kpis: dashboard.kpis,
    participation,
    requestsByStatus,
    activitiesByType,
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