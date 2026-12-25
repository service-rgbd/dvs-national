import { eq } from "drizzle-orm";

import { db, establishments } from "@workspace/db";

import { badRequest, forbidden, notFound } from "../lib/errors";
import { establishmentAllowedForScope } from "../lib/scope-policy";
import { isNationalRole, isSchoolHeadRole, type UserScope } from "./user-scope";

export async function assertEstablishmentInScope(
  scope: UserScope,
  establishmentId: string,
): Promise<{ id: string; name: string; drenaId: string }> {
  const [establishment] = await db
    .select({
      id: establishments.id,
      name: establishments.name,
      drenaId: establishments.drenaId,
      ddenaId: establishments.ddenaId,
      regionId: establishments.regionId,
    })
    .from(establishments)
    .where(eq(establishments.id, establishmentId))
    .limit(1);

  if (!establishment) {
    throw notFound("Établissement introuvable.");
  }

  if (!establishmentAllowedForScope(scope, establishment)) {
    throw forbidden("Cet établissement est hors de votre périmètre.");
  }

  return establishment;
}

export function resolveEstablishmentIdForCreate(
  scope: UserScope,
  requestedEstablishmentId?: string,
): string {
  if (isSchoolHeadRole(scope.roleCodes) && !scope.establishmentId) {
    throw forbidden("Votre compte n’est pas encore rattaché à un établissement.");
  }

  if (scope.establishmentId) {
    if (requestedEstablishmentId && requestedEstablishmentId !== scope.establishmentId) {
      throw forbidden("Vous ne pouvez créer des dossiers que pour votre établissement.");
    }
    return scope.establishmentId;
  }

  if (!requestedEstablishmentId) {
    throw badRequest("L'identifiant de l'établissement est requis.");
  }

  if (!isNationalRole(scope.roleCodes) && !scope.drenaId && !scope.ddenaId && !scope.regionId) {
    throw forbidden("Aucun périmètre géographique n'est associé à votre compte.");
  }

  return requestedEstablishmentId;
}
