import { and, count, desc, eq, gte, isNotNull, isNull, like, lt, type SQL } from "drizzle-orm";

import { activities, activityPublications, db, drena, establishments, requests } from "@workspace/db";
import { publicActivityPublicationCondition } from "./activity-publications";

import { normalizeActivityType } from "../lib/activity-rubrics";
import { writeAuditLog } from "../lib/audit";
import { badRequest, forbidden, notFound } from "../lib/errors";
import type { AuthenticatedUser } from "./auth";
import {
  assertEstablishmentInScope,
  resolveEstablishmentIdForCreate,
} from "./establishment-access";
import {
  establishmentScopeCondition,
  getUserScope,
  isNationalRole,
  isSchoolHeadRole,
  type UserScope,
} from "./user-scope";

export type ActivitySummary = {
  id: string;
  establishmentId: string;
  establishmentName: string;
  type: string;
  title: string;
  description: string | null;
  scheduledAt: Date | null;
  location: string | null;
  /** DREN héritée de l'établissement — pas de colonne sur l'activité. */
  drenaId: string | null;
  drenaName: string | null;
  submittedAt: Date | null;
  createdAt: Date;
};

/** Hors de l'établissement, seules les activités soumises sont visibles. */
export function submittedActivityCondition(scope: UserScope): SQL | undefined {
  if (isSchoolHeadRole(scope.roleCodes)) return isNull(activities.archiveBatchId);
  return and(isNull(activities.archiveBatchId), isNotNull(activities.submittedAt));
}

export type ActivityMonthFilter = "current" | "next";

/** Bornes UTC du mois calendaire (Abidjan, UTC+0). */
export function activityMonthBounds(month: ActivityMonthFilter, now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + (month === "next" ? 1 : 0), 1));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { start, end };
}

function mapActivity(row: {
  activity: typeof activities.$inferSelect;
  establishmentName: string;
  drenaId: string | null;
  drenaName: string | null;
}): ActivitySummary {
  return {
    id: row.activity.id,
    establishmentId: row.activity.establishmentId,
    establishmentName: row.establishmentName,
    type: row.activity.type,
    title: row.activity.title,
    description: row.activity.description,
    scheduledAt: row.activity.scheduledAt,
    location: row.activity.location,
    drenaId: row.drenaId,
    drenaName: row.drenaName,
    submittedAt: row.activity.submittedAt,
    createdAt: row.activity.createdAt,
  };
}

const activityColumns = {
  activity: activities,
  establishmentName: establishments.name,
  drenaId: establishments.drenaId,
  drenaName: drena.name,
};

function activitiesWithDrena() {
  return db
    .select(activityColumns)
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .leftJoin(drena, eq(establishments.drenaId, drena.id));
}

export async function listActivities(
  user: AuthenticatedUser,
  input: { page: number; pageSize: number; month?: ActivityMonthFilter },
) {
  const scope = await getUserScope(user);
  const filters: SQL[] = [];
  const scopeCondition = establishmentScopeCondition(scope);
  if (scopeCondition) filters.push(scopeCondition);
  const visibility = submittedActivityCondition(scope);
  if (visibility) filters.push(visibility);
  if (input.month) {
    const { start, end } = activityMonthBounds(input.month);
    filters.push(gte(activities.scheduledAt, start));
    filters.push(lt(activities.scheduledAt, end));
  }
  const whereClause = filters.length > 0 ? and(...filters) : undefined;
  const offset = (input.page - 1) * input.pageSize;
  const baseQuery = activitiesWithDrena();
  const ordered = whereClause ? baseQuery.where(whereClause) : baseQuery;
  const rows = await ordered
    .orderBy(input.month ? activities.scheduledAt : desc(activities.createdAt), desc(activities.createdAt))
    .limit(input.pageSize)
    .offset(offset);

  const countQuery = db
    .select({ total: count() })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id));

  const [totalRow] = whereClause ? await countQuery.where(whereClause) : await countQuery;
  const total = Number(totalRow?.total ?? 0);

  return {
    data: rows.map(mapActivity),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}

export async function getActivityById(user: AuthenticatedUser, activityId: string) {
  const scope = await getUserScope(user);
  const condition = establishmentScopeCondition(scope);

  const [row] = await activitiesWithDrena()
    .where(
      and(eq(activities.id, activityId), isNull(activities.archiveBatchId), condition),
    )
    .limit(1);

  if (!row) throw notFound("Activité introuvable.");
  if (!row.activity.submittedAt && !isSchoolHeadRole(scope.roleCodes)) {
    throw notFound("Activité introuvable.");
  }
  return mapActivity(row);
}

export async function createActivity(
  user: AuthenticatedUser,
  input: {
    establishmentId?: string;
    type?: string;
    rubrics?: string[];
    title: string;
    description?: string;
    scheduledAt?: Date;
    location?: string;
  },
) {
  const scope = await getUserScope(user);
  const establishmentId = resolveEstablishmentIdForCreate(scope, input.establishmentId);
  await assertEstablishmentInScope(scope, establishmentId);

  if (!isNationalRole(scope.roleCodes)) {
    const [estRow] = await db
      .select({ portalActivityAuthorized: establishments.portalActivityAuthorized })
      .from(establishments)
      .where(eq(establishments.id, establishmentId))
      .limit(1);
    if (!estRow?.portalActivityAuthorized) {
      throw badRequest(
        "Votre établissement n'est pas encore autorisé à enregistrer une activité. Contactez la DVS après l'entretien.",
      );
    }
  }

  if (!input.title.trim()) {
    throw badRequest("Le titre de l'activité est requis.");
  }
  if (!input.scheduledAt || Number.isNaN(input.scheduledAt.getTime())) {
    throw badRequest("La date de l'activité est requise.");
  }

  let activityType: string;
  try {
    activityType = normalizeActivityType({ type: input.type, rubrics: input.rubrics });
  } catch (error) {
    throw badRequest(error instanceof Error ? error.message : "Rubriques d'activité invalides.");
  }

  const [created] = await db
    .insert(activities)
    .values({
      establishmentId,
      type: activityType,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      scheduledAt: input.scheduledAt ?? null,
      location: input.location?.trim() || null,
      createdBy: user.id,
      submittedAt: isSchoolHeadRole(scope.roleCodes) ? null : new Date(),
    })
    .returning();

  if (!created) throw badRequest("Impossible de créer l'activité.");

  return getActivityById(user, created.id);
}

export async function submitActivity(user: AuthenticatedUser, activityId: string) {
  const scope = await getUserScope(user);
  if (!isSchoolHeadRole(scope.roleCodes)) {
    throw forbidden("Seul le directeur de l'établissement peut soumettre l'activité.");
  }
  const current = await getActivityById(user, activityId);
  if (current.submittedAt) return current;

  const submittedAt = new Date();
  await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(activities)
      .set({ submittedAt, updatedAt: submittedAt })
      .where(and(eq(activities.id, activityId), isNull(activities.archiveBatchId), isNull(activities.submittedAt)))
      .returning();

    if (!updated) return;

    await writeAuditLog(
      {
        userId: user.id,
        action: "activity.submit",
        entityType: "activity",
        entityId: activityId,
        previousValues: { submittedAt: null },
        newValues: { submittedAt: submittedAt.toISOString() },
      },
      tx,
    );
  });

  return getActivityById(user, activityId);
}

/** Activités avec demande validée — visible sur la vitrine publique. */
export async function listPublicActivities(input: {
  page: number;
  pageSize: number;
  type?: string;
  establishmentId?: string;
}) {
  const offset = (input.page - 1) * input.pageSize;
  const filters: SQL[] = [
    publicActivityPublicationCondition()!,
  ];

  if (input.type?.trim()) {
    const rubric = input.type.trim();
    filters.push(like(activities.type, `%${rubric}%`));
  }
  if (input.establishmentId?.trim()) {
    filters.push(eq(activities.establishmentId, input.establishmentId.trim()));
  }

  const whereClause = and(...filters);

  const rows = await activitiesWithDrena()
    .innerJoin(activityPublications, eq(activityPublications.activityId, activities.id))
    .innerJoin(requests, eq(activityPublications.requestId, requests.id))
    .where(whereClause)
    .orderBy(desc(activities.scheduledAt), desc(activities.createdAt), desc(activities.id))
    .limit(input.pageSize)
    .offset(offset);

  const [totalRow] = await db
    .select({ total: count() })
    .from(activities)
    .innerJoin(establishments, eq(activities.establishmentId, establishments.id))
    .innerJoin(activityPublications, eq(activityPublications.activityId, activities.id))
    .innerJoin(requests, eq(activityPublications.requestId, requests.id))
    .where(whereClause);

  const total = Number(totalRow?.total ?? 0);

  return {
    data: rows.map(mapActivity),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}
