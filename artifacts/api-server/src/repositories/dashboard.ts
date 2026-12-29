import { and, count, eq, inArray, isNull } from "drizzle-orm";

import { submittedActivityCondition } from "./activities";

import {
  activities,
  db,
  establishments,
  requests,
  roles,
  userRoles,
  users,
} from "@workspace/db";

import type { AuthenticatedUser } from "./auth";
import {
  establishmentScopeCondition,
  getUserScope,
  type UserScope,
} from "./user-scope";

export type DashboardKpis = {
  establishments: number;
  activities: number;
  requestsPending: number;
  requestsUnderReview: number;
};

export type AppDashboard = {
  profile: UserScope;
  kpis: DashboardKpis;
};

async function countEstablishments(scope: UserScope): Promise<number> {
  const condition = establishmentScopeCondition(scope);
  const query = db.select({ total: count() }).from(establishments);
  const [row] = condition ? await query.where(condition) : await query;
  return Number(row?.total ?? 0);
}

async function countActivities(scope: UserScope): Promise<number> {
  const establishmentCondition = establishmentScopeCondition(scope);
  const visibility = submittedActivityCondition(scope);
  const filters = [establishmentCondition, visibility].filter((item): item is NonNullable<typeof item> => Boolean(item));
  const whereClause = filters.length > 0 ? and(...filters) : undefined;

  const query = db
    .select({ total: count() })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id));
  const [row] = whereClause ? await query.where(whereClause) : await query;
  return Number(row?.total ?? 0);
}

async function countRequests(scope: UserScope, statuses: string[]): Promise<number> {
  const establishmentCondition = establishmentScopeCondition(scope);
  const statusCondition = inArray(
    requests.status,
    statuses as ("draft" | "submitted" | "under_review" | "forwarded")[],
  );

  if (!establishmentCondition) {
    const [row] = await db.select({ total: count() }).from(requests).where(and(isNull(requests.archiveBatchId),statusCondition));
    return Number(row?.total ?? 0);
  }

  const [row] = await db
    .select({ total: count() })
    .from(requests)
    .innerJoin(establishments, eq(requests.establishmentId, establishments.id))
    .where(and(establishmentCondition, isNull(requests.archiveBatchId), statusCondition));

  return Number(row?.total ?? 0);
}

async function getDrenaContact(drenaId: string) {
  const [row] = await db
    .select({ fullName: users.fullName, email: users.email })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .innerJoin(users, eq(userRoles.userId, users.id))
    .where(and(eq(roles.code, "drena_manager"), eq(userRoles.drenaId, drenaId)))
    .limit(1);

  return row ?? null;
}

export async function getAppDashboard(user: AuthenticatedUser): Promise<AppDashboard> {
  const profile = await getUserScope(user);
  const contact = profile.drenaId ? await getDrenaContact(profile.drenaId) : null;

  const [establishmentsTotal, activitiesTotal, requestsPending, requestsUnderReview] =
    await Promise.all([
      countEstablishments(profile),
      countActivities(profile),
      countRequests(profile, ["submitted", "draft"]),
      countRequests(profile, ["under_review", "forwarded"]),
    ]);

  return {
    profile: {
      ...profile,
      drenaContactName: contact?.fullName,
      drenaContactEmail: contact?.email,
    },
    kpis: {
      establishments: establishmentsTotal,
      activities: activitiesTotal,
      requestsPending,
      requestsUnderReview,
    },
  };
}
