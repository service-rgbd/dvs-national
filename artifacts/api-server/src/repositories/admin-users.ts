import { and, count, desc, eq, ilike, inArray, or } from "drizzle-orm";

import { db, drena, establishments, regions, roles, userRoles, users } from "@workspace/db";

import { writeAuditLog } from "../lib/audit";
import { badRequest, forbidden, notFound } from "../lib/errors";
import type { AuthenticatedUser } from "./auth";
import { deleteSessionsForUser, findUserByEmail, hashPassword } from "./auth";
import {
  actorCanReviewSchoolRegistrations,
  claimOfficialEstablishment,
  hasPendingSchoolRegistration,
  settlePendingSchoolRegistration,
} from "./school-registrations";
import {
  ADMIN_ROLE_CODES,
  isNationalRole,
  isSchoolHeadRoleCode,
  SCHOOL_HEAD_ROLE_CODES,
} from "./user-scope";

export type AdminDirectoryMember = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  roleCode: string;
  roleLabel: string;
  drenaId: string | null;
  drenaName: string | null;
  regionName: string | null;
  canReviewSchoolRegistrations: boolean;
};

export type AdminDirectoryDren = {
  id: string;
  name: string;
  regionName: string;
};

export type AdminDirectory = {
  canSeeAll: boolean;
  members: AdminDirectoryMember[];
  drena: AdminDirectoryDren[];
};

export type AdminUserSummary = {
  id: string;
  email: string;
  fullName: string;
  status: string;
  roleCode: string;
  roleLabel: string;
  establishmentId: string | null;
  establishmentName: string | null;
  drenaId: string | null;
  drenaName: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
};

const MANAGED_ACCOUNT_ROLE_CODES = [...SCHOOL_HEAD_ROLE_CODES, "drena_manager"] as const;

async function mapAdminUserRow(row: {
  user: typeof users.$inferSelect;
  roleCode: string;
  roleLabel: string;
  establishmentId: string | null;
  establishmentName: string | null;
  drenaId: string | null;
  drenaName: string | null;
}): Promise<AdminUserSummary> {
  return {
    id: row.user.id,
    email: row.user.email,
    fullName: row.user.fullName,
    status: row.user.status,
    roleCode: row.roleCode,
    roleLabel: row.roleLabel,
    establishmentId: row.establishmentId,
    establishmentName: row.establishmentName,
    drenaId: row.drenaId,
    drenaName: row.drenaName,
    lastLoginAt: row.user.lastLoginAt,
    createdAt: row.user.createdAt,
  };
}

export async function listAdminUsers(input: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ data: AdminUserSummary[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }> {
  const offset = (input.page - 1) * input.pageSize;
  const managedRoleRows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(inArray(roles.code, [...MANAGED_ACCOUNT_ROLE_CODES]));

  const roleIds = managedRoleRows.map((row) => row.id);
  if (roleIds.length === 0) {
    return {
      data: [],
      pagination: { page: input.page, pageSize: input.pageSize, total: 0, totalPages: 1 },
    };
  }

  const filters = [inArray(userRoles.roleId, roleIds)];
  if (input.search?.trim()) {
    const term = `%${input.search.trim()}%`;
    filters.push(or(ilike(users.email, term), ilike(users.fullName, term))!);
  }

  const whereClause = and(...filters);

  const rows = await db
    .select({
      user: users,
      roleCode: roles.code,
      roleLabel: roles.label,
      establishmentId: userRoles.establishmentId,
      establishmentName: establishments.name,
      drenaId: userRoles.drenaId,
      drenaName: drena.name,
    })
    .from(userRoles)
    .innerJoin(users, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .leftJoin(establishments, eq(userRoles.establishmentId, establishments.id))
    .leftJoin(drena, eq(userRoles.drenaId, drena.id))
    .where(whereClause)
    .orderBy(desc(users.createdAt))
    .limit(input.pageSize)
    .offset(offset);

  const [totalRow] = await db
    .select({ total: count() })
    .from(userRoles)
    .innerJoin(users, eq(userRoles.userId, users.id))
    .where(whereClause);

  const total = Number(totalRow?.total ?? 0);

  return {
    data: await Promise.all(rows.map(mapAdminUserRow)),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}

export async function getAdminUserById(userId: string): Promise<AdminUserSummary | null> {
  const [row] = await db
    .select({
      user: users,
      roleCode: roles.code,
      roleLabel: roles.label,
      establishmentId: userRoles.establishmentId,
      establishmentName: establishments.name,
      drenaId: userRoles.drenaId,
      drenaName: drena.name,
    })
    .from(userRoles)
    .innerJoin(users, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .leftJoin(establishments, eq(userRoles.establishmentId, establishments.id))
    .leftJoin(drena, eq(userRoles.drenaId, drena.id))
    .where(and(eq(users.id, userId), inArray(roles.code, [...MANAGED_ACCOUNT_ROLE_CODES])))
    .limit(1);

  if (!row) return null;
  return mapAdminUserRow(row);
}

async function createDrenaManagerAccount(
  actor: AuthenticatedUser,
  input: {
    email: string;
    fullName: string;
    password: string;
    drenaId?: string | null;
  },
): Promise<AdminUserSummary> {
  if (input.password.length < 12) {
    throw badRequest("Le mot de passe doit contenir au moins 12 caractères.");
  }

  if (!input.drenaId) {
    throw badRequest("Sélectionnez la DREN de ce responsable.");
  }

  const [directorate] = await db
    .select({
      id: drena.id,
      regionId: drena.regionId,
    })
    .from(drena)
    .where(eq(drena.id, input.drenaId))
    .limit(1);

  if (!directorate) {
    throw badRequest("DREN introuvable.");
  }

  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw badRequest("Un compte existe déjà avec cet e-mail.");
  }

  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, "drena_manager"))
    .limit(1);

  if (!role) {
    throw badRequest("Rôle introuvable.");
  }

  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(users)
    .values({
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      passwordHash,
      status: "active",
    })
    .returning();

  if (!created) {
    throw badRequest("Impossible de créer le compte.");
  }

  await db.insert(userRoles).values({
    userId: created.id,
    roleId: role.id,
    drenaId: directorate.id,
    regionId: directorate.regionId,
    grantedBy: actor.id,
  });

  const summary = await getAdminUserById(created.id);
  if (!summary) throw badRequest("Compte créé mais introuvable.");
  return summary;
}

export async function createAdminUser(
  actor: AuthenticatedUser,
  input: {
    email: string;
    fullName: string;
    password: string;
    roleCode: string;
    establishmentId?: string | null;
    drenaId?: string | null;
  },
): Promise<AdminUserSummary> {
  if (input.roleCode === "drena_manager") {
    return createDrenaManagerAccount(actor, input);
  }

  if (!isSchoolHeadRoleCode(input.roleCode)) {
    throw badRequest("Seuls les rôles directeur, fondateur ou responsable DREN peuvent être créés.");
  }

  if (!input.establishmentId) {
    throw badRequest("Sélectionnez l'établissement rattaché.");
  }

  if (input.password.length < 12) {
    throw badRequest("Le mot de passe doit contenir au moins 12 caractères.");
  }

  const [establishment] = await db
    .select({
      id: establishments.id,
      name: establishments.name,
      drenaId: establishments.drenaId,
      regionId: establishments.regionId,
      authorizedCycle: establishments.authorizedCycle,
    })
    .from(establishments)
    .where(eq(establishments.id, input.establishmentId))
    .limit(1);

  if (!establishment) {
    throw badRequest("Établissement introuvable.");
  }

  await claimOfficialEstablishment({
    establishmentId: establishment.id,
    drenaId: establishment.drenaId,
    cycle: input.roleCode === "school_head_secondary" ? "secondaire" : "primaire",
  });

  const cycle = establishment.authorizedCycle ?? "";
  const hasPrimary = cycle.includes("1");
  const hasSecondary = cycle.includes("2");

  if (input.roleCode === "school_head_primary" && !hasPrimary) {
    throw badRequest("Cet établissement n'a pas de cycle primaire (1) autorisé.");
  }

  if (input.roleCode === "school_head_secondary" && !hasSecondary) {
    throw badRequest("Cet établissement n'a pas de cycle secondaire (2) autorisé.");
  }

  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw badRequest("Un compte existe déjà avec cet e-mail.");
  }

  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, input.roleCode))
    .limit(1);

  if (!role) {
    throw badRequest("Rôle introuvable.");
  }

  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(users)
    .values({
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      passwordHash,
      status: "active",
    })
    .returning();

  if (!created) {
    throw badRequest("Impossible de créer le compte.");
  }

  await db.insert(userRoles).values({
    userId: created.id,
    roleId: role.id,
    establishmentId: establishment.id,
    drenaId: establishment.drenaId,
    regionId: establishment.regionId,
    grantedBy: actor.id,
  });

  const summary = await getAdminUserById(created.id);
  if (!summary) throw badRequest("Compte créé mais introuvable.");
  return summary;
}

export async function listAdminDirectory(actor: AuthenticatedUser): Promise<AdminDirectory> {
  const canSeeAll = isNationalRole(actor.roles.map((role) => role.code));

  const memberRows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      status: users.status,
      roleCode: roles.code,
      roleLabel: roles.label,
      drenaId: userRoles.drenaId,
      drenaName: drena.name,
      regionName: regions.name,
      canReviewSchoolRegistrations: users.canReviewSchoolRegistrations,
    })
    .from(userRoles)
    .innerJoin(users, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .leftJoin(drena, eq(userRoles.drenaId, drena.id))
    .leftJoin(regions, eq(drena.regionId, regions.id))
    .where(inArray(roles.code, [...ADMIN_ROLE_CODES]))
    .orderBy(users.fullName);

  const drenaRows = canSeeAll
    ? await db
        .select({
          id: drena.id,
          name: drena.name,
          regionName: regions.name,
        })
        .from(drena)
        .innerJoin(regions, eq(drena.regionId, regions.id))
        .orderBy(regions.name, drena.name)
    : [];

  return {
    canSeeAll,
    members: memberRows.map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      status: row.status,
      roleCode: row.roleCode,
      roleLabel: row.roleLabel,
      drenaId: row.drenaId,
      drenaName: row.drenaName,
      regionName: row.regionName,
      canReviewSchoolRegistrations: row.canReviewSchoolRegistrations,
    })),
    drena: drenaRows,
  };
}

export async function updateAdminUser(
  actor: AuthenticatedUser,
  userId: string,
  input: { status: "active" | "inactive" },
): Promise<AdminUserSummary> {
  const existing = await getAdminUserById(userId);
  if (!existing) throw notFound("Compte introuvable.");

  const reviewsRegistration =
    input.status === "active" &&
    (existing.status === "pending_verification" || (await hasPendingSchoolRegistration(userId)));

  if (reviewsRegistration && !(await actorCanReviewSchoolRegistrations(actor))) {
    throw forbidden(
      "La validation des inscriptions est réservée à l’administrateur, ou au collaborateur DVS qu’il a autorisé.",
    );
  }

  if (
    input.status === "active" &&
    isSchoolHeadRoleCode(existing.roleCode) &&
    !existing.establishmentId
  ) {
    if (reviewsRegistration) {
      await settlePendingSchoolRegistration(userId);
      const refreshed = await getAdminUserById(userId);
      if (!refreshed?.establishmentId) {
        throw badRequest(
          "Rattachez ce compte à un établissement du référentiel avant de l’activer.",
        );
      }
    } else {
      throw badRequest(
        "Rattachez ce compte à un établissement du référentiel avant de l’activer.",
      );
    }
  } else if (input.status === "active") {
    await settlePendingSchoolRegistration(userId);
  }

  await db
    .update(users)
    .set({ status: input.status, updatedAt: new Date() })
    .where(eq(users.id, userId));

  if (input.status === "inactive") {
    await deleteSessionsForUser(userId);
  }

  await writeAuditLog({
    userId: actor.id,
    action: input.status === "inactive" ? "account.suspend" : "account.activate",
    entityType: "user",
    entityId: userId,
    previousValues: { status: existing.status },
    newValues: { status: input.status },
  });

  const updated = await getAdminUserById(userId);
  if (!updated) throw notFound("Compte introuvable.");
  return updated;
}
