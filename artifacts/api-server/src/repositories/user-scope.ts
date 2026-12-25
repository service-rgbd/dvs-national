import { eq, type SQL } from "drizzle-orm";

import { db, ddena, drena, establishments, regions, roles, userRoles } from "@workspace/db";

import { getPrimaryRoleCode } from "../lib/role-priority";
import {
  ADMIN_ROLE_CODES,
  NATIONAL_ROLE_CODES,
  SCHOOL_HEAD_ROLE_CODES,
  UNLINKED_SCOPE_ID,
  isNationalRole,
  isSchoolHeadRole,
  isSchoolHeadRoleCode,
  resolveAssignments,
  schoolHeadEstablishmentId,
  type RoleAssignmentRow,
  type ScopeIdentity,
} from "../lib/scope-policy";
import { scopeCondition, type ScopeColumns } from "../lib/scope-sql";
import type { AuthenticatedUser } from "./auth";

export { scopeCondition, type ScopeColumns };

export {
  ADMIN_ROLE_CODES,
  NATIONAL_ROLE_CODES,
  SCHOOL_HEAD_ROLE_CODES,
  UNLINKED_SCOPE_ID,
  isNationalRole,
  isSchoolHeadRole,
  isSchoolHeadRoleCode,
  schoolHeadEstablishmentId,
};

export type UserScope = ScopeIdentity & {
  primaryRoleCode: string;
  primaryRoleLabel: string;
  scopeLabel: string;
  drenaName?: string;
  ddenaName?: string;
  drenaContactName?: string;
  drenaContactEmail?: string;
  /** Profils établissement — feu vert DVS pour créer une activité. */
  portalActivityAuthorized?: boolean | null;
};

export const establishmentScopeColumns = {
  establishmentId: establishments.id,
  drenaId: establishments.drenaId,
  ddenaId: establishments.ddenaId,
  regionId: establishments.regionId,
} satisfies ScopeColumns;

/** Filtre établissement / DDENA / DRENA / région ; hors national sans rattachement = aucun dossier. */
export function establishmentScopeCondition(scope: UserScope): SQL | undefined {
  return scopeCondition(scope, { ...establishmentScopeColumns, denyColumn: establishments.id });
}

async function loadUserRoleRows(userId: string) {
  return db
    .select({
      roleCode: roles.code,
      roleLabel: roles.label,
      regionId: userRoles.regionId,
      regionName: regions.name,
      drenaId: userRoles.drenaId,
      drenaName: drena.name,
      drenaRegionId: drena.regionId,
      ddenaId: userRoles.ddenaId,
      ddenaName: ddena.name,
      ddenaRegionId: ddena.regionId,
      ddenaParentDrenaId: ddena.drenaId,
      establishmentId: userRoles.establishmentId,
      establishmentName: establishments.name,
      establishmentRegionId: establishments.regionId,
      establishmentDrenaId: establishments.drenaId,
      establishmentDdenaId: establishments.ddenaId,
    })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .leftJoin(regions, eq(userRoles.regionId, regions.id))
    .leftJoin(drena, eq(userRoles.drenaId, drena.id))
    .leftJoin(ddena, eq(userRoles.ddenaId, ddena.id))
    .leftJoin(establishments, eq(userRoles.establishmentId, establishments.id))
    .where(eq(userRoles.userId, userId));
}

function usable(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toAssignmentRow(row: Awaited<ReturnType<typeof loadUserRoleRows>>[number]): RoleAssignmentRow {
  return {
    roleCode: row.roleCode,
    regionId: row.regionId,
    drenaId: row.drenaId,
    ddenaId: row.ddenaId,
    establishmentId: row.establishmentId,
    regionExists: usable(row.regionId) ? Boolean(row.regionName) : undefined,
    drenaExists: usable(row.drenaId) ? Boolean(row.drenaName) : undefined,
    ddenaExists: usable(row.ddenaId) ? Boolean(row.ddenaName) : undefined,
    establishmentExists: usable(row.establishmentId) ? Boolean(row.establishmentName) : undefined,
    drenaRegionId: row.drenaRegionId,
    ddenaRegionId: row.ddenaRegionId,
    ddenaParentDrenaId: row.ddenaParentDrenaId,
    establishmentRegionId: row.establishmentRegionId,
    establishmentDrenaId: row.establishmentDrenaId,
    establishmentDdenaId: row.establishmentDdenaId,
  };
}

export async function getUserScope(user: AuthenticatedUser): Promise<UserScope> {
  const roleRows = await loadUserRoleRows(user.id);
  const roleCodes = roleRows.map((row) => row.roleCode);
  const primaryRoleCode = getPrimaryRoleCode(roleCodes) ?? roleCodes[0] ?? "unknown";
  const primaryRow =
    roleRows.find((row) => row.roleCode === primaryRoleCode) ?? roleRows[0];

  const resolved = resolveAssignments(roleRows.map(toAssignmentRow), user.status);
  const denied = resolved.scopeDecision !== "allow";

  let scopeLabel = "Aucun périmètre associé";
  let drenaName: string | undefined;
  let ddenaName: string | undefined;
  let portalActivityAuthorized: boolean | undefined;
  let drenaContactName: string | undefined;
  let drenaContactEmail: string | undefined;

  if (!denied && isNationalRole(roleCodes) && !isSchoolHeadRole(roleCodes)) {
    scopeLabel = "Périmètre national";
  } else if (!denied && resolved.establishmentId) {
    const source = roleRows.find((row) => row.establishmentId === resolved.establishmentId);
    scopeLabel = source?.establishmentName ?? "Votre établissement";
    const [fromSchool] = await db
      .select({
        drenaId: establishments.drenaId,
        drenaName: drena.name,
        ddenaId: establishments.ddenaId,
        portalActivityAuthorized: establishments.portalActivityAuthorized,
      })
      .from(establishments)
      .innerJoin(drena, eq(establishments.drenaId, drena.id))
      .where(eq(establishments.id, resolved.establishmentId))
      .limit(1);
    portalActivityAuthorized = fromSchool?.portalActivityAuthorized;
    drenaName = fromSchool?.drenaName ?? source?.drenaName ?? undefined;
  } else if (!denied && resolved.ddenaId) {
    const source = roleRows.find((row) => row.ddenaId === resolved.ddenaId);
    ddenaName = source?.ddenaName ?? undefined;
    drenaName = source?.drenaName ?? undefined;
    scopeLabel = ddenaName ?? "Périmètre DDENA";
  } else if (!denied && resolved.drenaId) {
    const source = roleRows.find((row) => row.drenaId === resolved.drenaId);
    drenaName = source?.drenaName ?? undefined;
    scopeLabel = drenaName ?? "Périmètre DRENA";
  } else if (!denied && primaryRoleCode === "external_partner") {
    scopeLabel = "Accès partenaire restreint";
  } else if (denied) {
    scopeLabel = resolved.scopeDecision === "ambiguous" ? "Périmètre ambigu — accès refusé" : "Aucun périmètre associé";
  }

  return {
    primaryRoleCode,
    primaryRoleLabel: primaryRow?.roleLabel ?? primaryRoleCode,
    scopeLabel,
    roleCodes,
    accountStatus: user.status,
    scopeDecision: resolved.scopeDecision,
    regionId: denied ? undefined : resolved.regionId,
    drenaId: denied ? undefined : resolved.drenaId,
    drenaName,
    ddenaId: denied ? undefined : resolved.ddenaId,
    ddenaName,
    establishmentId: denied ? undefined : resolved.establishmentId,
    portalActivityAuthorized,
    drenaContactName,
    drenaContactEmail,
  };
}
