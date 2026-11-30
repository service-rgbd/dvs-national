import { and, desc, eq, inArray } from "drizzle-orm";

import {
  activities,
  db,
  establishments,
  mediaPublications,
  mediaPublicationStatusHistory,
  requestStatusHistory,
  requests,
  roles,
  userRoles,
  users,
} from "@workspace/db";

const ADMIN_ROLES = ["dvs_director", "dvs_staff", "drena_manager"] as const;

export type AdminDecision = {
  id: string;
  kind: "sortie" | "photo";
  action: "approved" | "published";
  at: string;
  title: string;
  establishmentName: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  resourceId: string;
};

export async function listAdminDecisions(): Promise<{ decisions: AdminDecision[] }> {
  const requestRows = await db
    .select({
      id: requestStatusHistory.id,
      at: requestStatusHistory.createdAt,
      requestId: requests.id,
      title: activities.title,
      establishmentName: establishments.name,
      actorId: users.id,
      actorName: users.fullName,
      actorEmail: users.email,
      actorRole: roles.label,
    })
    .from(requestStatusHistory)
    .innerJoin(requests, eq(requestStatusHistory.requestId, requests.id))
    .innerJoin(establishments, eq(requests.establishmentId, establishments.id))
    .leftJoin(activities, eq(requests.activityId, activities.id))
    .innerJoin(users, eq(requestStatusHistory.changedBy, users.id))
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(requestStatusHistory.newStatus, "approved"), inArray(roles.code, [...ADMIN_ROLES])))
    .orderBy(desc(requestStatusHistory.createdAt));

  const mediaRows = await db
    .select({
      id: mediaPublicationStatusHistory.id,
      at: mediaPublicationStatusHistory.createdAt,
      newStatus: mediaPublicationStatusHistory.newStatus,
      publicationId: mediaPublications.id,
      title: mediaPublications.title,
      establishmentName: establishments.name,
      actorId: users.id,
      actorName: users.fullName,
      actorEmail: users.email,
      actorRole: roles.label,
    })
    .from(mediaPublicationStatusHistory)
    .innerJoin(mediaPublications, eq(mediaPublicationStatusHistory.publicationId, mediaPublications.id))
    .innerJoin(establishments, eq(mediaPublications.establishmentId, establishments.id))
    .innerJoin(users, eq(mediaPublicationStatusHistory.changedBy, users.id))
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(
      and(
        inArray(mediaPublicationStatusHistory.newStatus, ["approved", "published"]),
        inArray(roles.code, [...ADMIN_ROLES]),
      ),
    )
    .orderBy(desc(mediaPublicationStatusHistory.createdAt));

  const seen = new Set<string>();
  const decisions: AdminDecision[] = [];

  for (const row of requestRows) {
    const id = `sortie-${row.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    decisions.push({
      id,
      kind: "sortie",
      action: "approved",
      at: row.at.toISOString(),
      title: row.title ?? "Demande de sortie",
      establishmentName: row.establishmentName,
      actorId: row.actorId,
      actorName: row.actorName,
      actorEmail: row.actorEmail,
      actorRole: row.actorRole,
      resourceId: row.requestId,
    });
  }

  for (const row of mediaRows) {
    const id = `photo-${row.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    decisions.push({
      id,
      kind: "photo",
      action: row.newStatus === "published" ? "published" : "approved",
      at: row.at.toISOString(),
      title: row.title,
      establishmentName: row.establishmentName,
      actorId: row.actorId,
      actorName: row.actorName,
      actorEmail: row.actorEmail,
      actorRole: row.actorRole,
      resourceId: row.publicationId,
    });
  }

  return {
    decisions: decisions.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80),
  };
}
