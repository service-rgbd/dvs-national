/**
 * Politique de périmètre PNIGVS — fonctions pures, sans accès base.
 * Refus par défaut : aucun accès national implicite hors rôles nationaux
 * explicitement listés, aucun élargissement dû à un champ null, une relation
 * absente ou un paramètre client.
 */

export const NATIONAL_ROLE_CODES = ["dvs_director", "dvs_staff"] as const;
export const SCHOOL_HEAD_ROLE_CODES = ["school_head_primary", "school_head_secondary"] as const;
export const ADMIN_ROLE_CODES = [...NATIONAL_ROLE_CODES, "drena_manager"] as const;

const NATIONAL_ROLES = new Set<string>(NATIONAL_ROLE_CODES);
const SCHOOL_HEAD_ROLES = new Set<string>(SCHOOL_HEAD_ROLE_CODES);

/**
 * Conservé pour compatibilité d'export. Le refus SQL n'utilise plus
 * d'identifiant sentinelle.
 */
export const UNLINKED_SCOPE_ID = "00000000-0000-0000-0000-000000000000";

export type ScopeDecision = "allow" | "deny" | "ambiguous";

export type ScopeIdentity = {
  roleCodes: string[];
  regionId?: string;
  drenaId?: string;
  ddenaId?: string;
  establishmentId?: string;
  /** Compte actif exigé pour toute autorisation. */
  accountStatus?: string;
  /** Décision déjà résolue ; deny/ambiguous ferment tout accès. */
  scopeDecision?: ScopeDecision;
};

export type ScopeFilter =
  | { kind: "all" }
  | { kind: "establishment"; id: string }
  | { kind: "ddena"; id: string }
  | { kind: "drena"; id: string }
  | { kind: "region"; id: string }
  | { kind: "deny" };

export type ScopeColumnAvailability = {
  ddena: boolean;
  region: boolean;
};

export type EstablishmentGeo = {
  id: string;
  drenaId: string;
  ddenaId: string | null;
  regionId: string;
};

export type DocumentScopeTarget = {
  isPublic: boolean;
  establishmentId: string | null;
  drenaId: string | null;
};

export type RegistrationListScope =
  | { mode: "all" }
  | { mode: "drena"; drenaId: string }
  | { mode: "deny" };

export function isNationalRole(roleCodes: string[]): boolean {
  return roleCodes.some((code) => NATIONAL_ROLES.has(code));
}

export function isSchoolHeadRoleCode(roleCode: string): boolean {
  return SCHOOL_HEAD_ROLES.has(roleCode);
}

export function isSchoolHeadRole(roleCodes: string[]): boolean {
  return roleCodes.some(isSchoolHeadRoleCode);
}

function usableId(value: string | undefined | null): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function accountIsActive(scope: ScopeIdentity): boolean {
  if (scope.accountStatus === undefined) return true;
  return scope.accountStatus === "active";
}

function scopeIsClosed(scope: ScopeIdentity): boolean {
  return (
    !accountIsActive(scope) ||
    scope.scopeDecision === "deny" ||
    scope.scopeDecision === "ambiguous"
  );
}

/** Un directeur ou fondateur ne voit que son établissement, jamais la DREN entière. */
export function schoolHeadEstablishmentId(scope: ScopeIdentity): string | undefined {
  if (!isSchoolHeadRole(scope.roleCodes)) return undefined;
  return usableId(scope.establishmentId);
}

/** Écriture de la fiche : décision explicite, compte actif et unique école rattachée. */
export function canEditOwnEstablishmentFiche(scope: ScopeIdentity, targetId: string): boolean {
  return scope.scopeDecision === "allow" && scope.accountStatus === "active" &&
    Boolean(targetId) && schoolHeadEstablishmentId(scope) === targetId;
}


/**
 * Décide le filtre de lecture. `all` n'est renvoyé que pour un rôle national
 * expressément autorisé, compte actif, sans ambiguïté.
 *
 * Un rattachement DDENA n'est jamais élargi vers la DRENA parente.
 * Un chef d'établissement reste borné à son école, y compris s'il porte aussi
 * un rôle national (règle déjà couverte par les tests de périmètre).
 */
export function resolveScopeFilter(
  scope: ScopeIdentity,
  available: ScopeColumnAvailability,
): ScopeFilter {
  if (scopeIsClosed(scope)) {
    return { kind: "deny" };
  }

  if (isSchoolHeadRole(scope.roleCodes)) {
    const ownEstablishmentId = schoolHeadEstablishmentId(scope);
    if (!ownEstablishmentId) return { kind: "deny" };
    return { kind: "establishment", id: ownEstablishmentId };
  }

  if (isNationalRole(scope.roleCodes)) {
    return { kind: "all" };
  }

  const establishmentId = usableId(scope.establishmentId);
  if (establishmentId) {
    return { kind: "establishment", id: establishmentId };
  }

  const ddenaId = usableId(scope.ddenaId);
  if (ddenaId) {
    if (!available.ddena) return { kind: "deny" };
    return { kind: "ddena", id: ddenaId };
  }

  const drenaId = usableId(scope.drenaId);
  if (drenaId) {
    return { kind: "drena", id: drenaId };
  }

  const regionId = usableId(scope.regionId);
  if (regionId) {
    if (!available.region) return { kind: "deny" };
    return { kind: "region", id: regionId };
  }

  return { kind: "deny" };
}

export function establishmentAllowedForScope(
  scope: ScopeIdentity,
  establishment: EstablishmentGeo,
): boolean {
  if (scopeIsClosed(scope)) return false;

  if (isSchoolHeadRole(scope.roleCodes)) {
    const ownEstablishmentId = schoolHeadEstablishmentId(scope);
    return Boolean(ownEstablishmentId && establishment.id === ownEstablishmentId);
  }

  if (isNationalRole(scope.roleCodes)) {
    return true;
  }

  const establishmentId = usableId(scope.establishmentId);
  if (establishmentId) {
    return establishment.id === establishmentId;
  }

  const ddenaId = usableId(scope.ddenaId);
  if (ddenaId) {
    return establishment.ddenaId === ddenaId;
  }

  const drenaId = usableId(scope.drenaId);
  if (drenaId) {
    return establishment.drenaId === drenaId;
  }

  const regionId = usableId(scope.regionId);
  if (regionId) {
    return establishment.regionId === regionId;
  }

  return false;
}

export function documentVisibleToScope(
  scope: ScopeIdentity,
  document: DocumentScopeTarget,
  establishment?: EstablishmentGeo | null,
): boolean {
  if (document.isPublic) return true;
  if (scopeIsClosed(scope)) return false;

  if (isSchoolHeadRole(scope.roleCodes)) {
    const ownEstablishmentId = schoolHeadEstablishmentId(scope);
    return Boolean(ownEstablishmentId && document.establishmentId === ownEstablishmentId);
  }

  if (isNationalRole(scope.roleCodes)) return true;

  const establishmentId = usableId(scope.establishmentId);
  if (establishmentId) {
    return document.establishmentId === establishmentId;
  }

  if (usableId(scope.ddenaId)) {
    return Boolean(establishment && establishmentAllowedForScope(scope, establishment));
  }

  if (usableId(scope.drenaId)) {
    if (document.drenaId && document.drenaId === scope.drenaId) return true;
    return Boolean(establishment && establishment.drenaId === scope.drenaId);
  }

  if (usableId(scope.regionId)) {
    return Boolean(establishment && establishment.regionId === scope.regionId);
  }

  return false;
}

/**
 * Les inscriptions scolaires n'ont pas de colonne DDENA.
 * Un profil DDENA ne doit donc pas recevoir la liste DRENA entière.
 */
export function registrationListScope(scope: ScopeIdentity): RegistrationListScope {
  if (scopeIsClosed(scope)) return { mode: "deny" };

  if (isNationalRole(scope.roleCodes) && !isSchoolHeadRole(scope.roleCodes)) {
    return { mode: "all" };
  }

  if (isSchoolHeadRole(scope.roleCodes) || usableId(scope.establishmentId) || usableId(scope.ddenaId)) {
    return { mode: "deny" };
  }

  const drenaId = usableId(scope.drenaId);
  if (drenaId) {
    return { mode: "drena", drenaId };
  }

  return { mode: "deny" };
}

/** Simule un agrégat : un compteur ne doit jamais inclure hors périmètre. */
export function countInScope<T extends EstablishmentGeo>(
  scope: ScopeIdentity,
  rows: T[],
): number {
  return rows.filter((row) => establishmentAllowedForScope(scope, row)).length;
}

export type RoleAssignmentRow = {
  roleCode: string;
  regionId?: string | null;
  drenaId?: string | null;
  ddenaId?: string | null;
  establishmentId?: string | null;
  regionExists?: boolean;
  drenaExists?: boolean;
  ddenaExists?: boolean;
  establishmentExists?: boolean;
  drenaRegionId?: string | null;
  ddenaRegionId?: string | null;
  ddenaParentDrenaId?: string | null;
  establishmentRegionId?: string | null;
  establishmentDrenaId?: string | null;
  establishmentDdenaId?: string | null;
};

export type ResolvedAssignmentScope = {
  scopeDecision: ScopeDecision;
  regionId?: string;
  drenaId?: string;
  ddenaId?: string;
  establishmentId?: string;
  reason?: string;
};

function usable(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function assignmentOrphan(row: RoleAssignmentRow): boolean {
  if (usable(row.regionId) && row.regionExists === false) return true;
  if (usable(row.drenaId) && row.drenaExists === false) return true;
  if (usable(row.ddenaId) && row.ddenaExists === false) return true;
  if (usable(row.establishmentId) && row.establishmentExists === false) return true;
  return false;
}

function assignmentGeoInconsistent(row: RoleAssignmentRow): boolean {
  const regionId = usable(row.regionId);
  const drenaId = usable(row.drenaId);
  const ddenaId = usable(row.ddenaId);
  const establishmentId = usable(row.establishmentId);

  if (drenaId && regionId && usable(row.drenaRegionId) && row.drenaRegionId !== regionId) {
    return true;
  }
  if (ddenaId && regionId && usable(row.ddenaRegionId) && row.ddenaRegionId !== regionId) {
    return true;
  }
  if (ddenaId && drenaId && usable(row.ddenaParentDrenaId) && row.ddenaParentDrenaId !== drenaId) {
    return true;
  }
  if (establishmentId) {
    if (drenaId && usable(row.establishmentDrenaId) && row.establishmentDrenaId !== drenaId) {
      return true;
    }
    if (regionId && usable(row.establishmentRegionId) && row.establishmentRegionId !== regionId) {
      return true;
    }
    if (ddenaId && usable(row.establishmentDdenaId) && row.establishmentDdenaId !== ddenaId) {
      return true;
    }
  }
  return false;
}

type PerimeterKey =
  | { kind: "national" }
  | { kind: "partner" }
  | { kind: "establishment"; id: string }
  | { kind: "ddena"; id: string }
  | { kind: "drena"; id: string }
  | { kind: "region"; id: string }
  | { kind: "none" };

function perimeterOf(row: RoleAssignmentRow): PerimeterKey {
  if (isSchoolHeadRoleCode(row.roleCode)) {
    const establishmentId = usable(row.establishmentId);
    return establishmentId ? { kind: "establishment", id: establishmentId } : { kind: "none" };
  }
  if (NATIONAL_ROLES.has(row.roleCode)) {
    return { kind: "national" };
  }
  if (row.roleCode === "external_partner") {
    return { kind: "partner" };
  }
  const establishmentId = usable(row.establishmentId);
  if (establishmentId) return { kind: "establishment", id: establishmentId };
  const ddenaId = usable(row.ddenaId);
  if (ddenaId) return { kind: "ddena", id: ddenaId };
  const drenaId = usable(row.drenaId);
  if (drenaId) return { kind: "drena", id: drenaId };
  const regionId = usable(row.regionId);
  if (regionId) return { kind: "region", id: regionId };
  return { kind: "none" };
}

function samePerimeter(a: PerimeterKey, b: PerimeterKey): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "establishment" && b.kind === "establishment") return a.id === b.id;
  if (a.kind === "ddena" && b.kind === "ddena") return a.id === b.id;
  if (a.kind === "drena" && b.kind === "drena") return a.id === b.id;
  if (a.kind === "region" && b.kind === "region") return a.id === b.id;
  return true;
}

/**
 * Construit un périmètre à partir des affectations, sans fusionner des champs
 * issus de lignes différentes. Toute ambiguïté est refusée.
 */
export function resolveAssignments(
  rows: RoleAssignmentRow[],
  accountStatus = "active",
): ResolvedAssignmentScope {
  if (accountStatus !== "active") {
    return { scopeDecision: "deny", reason: "compte_inactif" };
  }
  if (rows.length === 0) {
    return { scopeDecision: "deny", reason: "aucune_affectation" };
  }
  if (rows.some(assignmentOrphan)) {
    return { scopeDecision: "deny", reason: "reference_orpheline" };
  }
  if (rows.some(assignmentGeoInconsistent)) {
    return { scopeDecision: "deny", reason: "geo_incoherente" };
  }

  const perimeters = rows.map(perimeterOf);
  if (perimeters.some((item) => item.kind === "none" && !rows.every((row) => NATIONAL_ROLES.has(row.roleCode) || row.roleCode === "external_partner"))) {
    const territorial = rows.filter(
      (row) => !NATIONAL_ROLES.has(row.roleCode) && row.roleCode !== "external_partner",
    );
    if (territorial.some((row) => perimeterOf(row).kind === "none")) {
      return { scopeDecision: "deny", reason: "affectation_nulle" };
    }
  }

  const schoolHeads = rows.filter((row) => isSchoolHeadRoleCode(row.roleCode));
  if (schoolHeads.length > 0) {
    const ids = new Set(
      schoolHeads.map((row) => usable(row.establishmentId)).filter((id): id is string => Boolean(id)),
    );
    if (ids.size !== 1) {
      return { scopeDecision: ids.size === 0 ? "deny" : "ambiguous", reason: "etablissements_multiples" };
    }
    const establishmentId = [...ids][0];
    const source = schoolHeads.find((row) => usable(row.establishmentId) === establishmentId)!;
    return {
      scopeDecision: "allow",
      establishmentId,
      drenaId: usable(source.establishmentDrenaId) ?? usable(source.drenaId),
      ddenaId: usable(source.establishmentDdenaId) ?? usable(source.ddenaId),
      regionId: usable(source.establishmentRegionId) ?? usable(source.regionId),
    };
  }

  const nationalRows = rows.filter((row) => NATIONAL_ROLES.has(row.roleCode));
  const nonNational = rows.filter((row) => !NATIONAL_ROLES.has(row.roleCode));
  if (nationalRows.length > 0 && nonNational.length > 0) {
    return { scopeDecision: "ambiguous", reason: "role_national_et_territorial" };
  }
  if (nationalRows.length > 0) {
    return { scopeDecision: "allow" };
  }

  const distinct: PerimeterKey[] = [];
  for (const perimeter of perimeters) {
    if (!distinct.some((item) => samePerimeter(item, perimeter))) {
      distinct.push(perimeter);
    }
  }
  if (distinct.length !== 1) {
    return { scopeDecision: "ambiguous", reason: "perimetres_incompatibles" };
  }

  const only = distinct[0];
  const source = rows[0];
  if (only.kind === "partner" || only.kind === "none") {
    return { scopeDecision: "deny", reason: only.kind === "partner" ? "partenaire" : "affectation_nulle" };
  }
  if (only.kind === "establishment") {
    return {
      scopeDecision: "allow",
      establishmentId: only.id,
      drenaId: usable(source.establishmentDrenaId) ?? usable(source.drenaId),
      ddenaId: usable(source.establishmentDdenaId) ?? usable(source.ddenaId),
      regionId: usable(source.establishmentRegionId) ?? usable(source.regionId),
    };
  }
  if (only.kind === "ddena") {
    return {
      scopeDecision: "allow",
      ddenaId: only.id,
      drenaId: usable(source.ddenaParentDrenaId) ?? usable(source.drenaId),
      regionId: usable(source.ddenaRegionId) ?? usable(source.regionId),
    };
  }
  if (only.kind === "drena") {
    return {
      scopeDecision: "allow",
      drenaId: only.id,
      regionId: usable(source.drenaRegionId) ?? usable(source.regionId),
    };
  }
  if (only.kind === "region") {
    return { scopeDecision: "allow", regionId: only.id };
  }
  return { scopeDecision: "deny", reason: "indetermine" };
}
