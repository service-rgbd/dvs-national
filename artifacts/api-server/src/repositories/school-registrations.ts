import { and, count, desc, eq, inArray } from "drizzle-orm";

import {
  db,
  drena,
  establishments,
  localities,
  roles,
  schoolRegistrations,
  userRoles,
  users,
} from "@workspace/db";

import { badRequest, notFound } from "../lib/errors";
import { findUserByEmail, hashPassword } from "./auth";

export type SchoolCycle = "primaire" | "secondaire";

export type SchoolRegistrationSummary = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  establishmentName: string;
  matchedEstablishmentName: string | null;
  establishmentId: string | null;
  drenaId: string;
  drenaName: string;
  cycle: string;
  status: string;
  userStatus: string;
  createdAt: Date;
};

const SCHOOL_HEAD_ROLE_CODES = ["school_head_primary", "school_head_secondary"] as const;

function normalizeName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Crée la fiche dans le référentiel de la DREN, ou rattache le compte si le nom existe déjà. */
export async function enrollSchoolEstablishment(input: {
  name: string;
  drenaId: string;
  regionId: string;
  cycle: SchoolCycle;
  exceptUserId?: string;
}) {
  const name = input.name.trim();
  const needle = normalizeName(name);
  const official = await db
    .select({
      id: establishments.id,
      name: establishments.name,
    })
    .from(establishments)
    .where(and(eq(establishments.drenaId, input.drenaId), eq(establishments.status, "active")));

  const already = official.find((row) => normalizeName(row.name) === needle);
  if (already) {
    return claimOfficialEstablishment({
      establishmentId: already.id,
      drenaId: input.drenaId,
      cycle: input.cycle,
      exceptUserId: input.exceptUserId,
    });
  }

  const places = await db
    .select({ id: localities.id, name: localities.name })
    .from(localities)
    .where(eq(localities.drenaId, input.drenaId));

  const locality = places
    .map((place) => ({ place, key: normalizeName(place.name) }))
    .filter((item) => item.key.length >= 4 && needle.includes(item.key))
    .sort((left, right) => right.key.length - left.key.length)[0]?.place;

  const fallback = places[0];
  const chosen = locality ?? fallback;
  if (!chosen) {
    throw badRequest("Aucune localité n’est rattachée à cette DREN.");
  }

  const usedCodes = new Set(official.map(() => ""));
  const codeRows = await db
    .select({ code: establishments.establishmentCode })
    .from(establishments)
    .where(eq(establishments.drenaId, input.drenaId));
  for (const row of codeRows) usedCodes.add(row.code);

  let establishmentCode = "";
  for (let number = 900001; number <= 909999; number += 1) {
    const candidate = String(number);
    if (!usedCodes.has(candidate)) {
      establishmentCode = candidate;
      break;
    }
  }
  if (!establishmentCode) {
    throw badRequest("Impossible d’attribuer un code à cet établissement.");
  }

  const cycleValue = input.cycle === "secondaire" ? "2" : "1";
  const [created] = await db
    .insert(establishments)
    .values({
      regionId: input.regionId,
      drenaId: input.drenaId,
      localityId: chosen.id,
      establishmentCode,
      name,
      authorizedCycle: cycleValue,
      recognizedCycle: cycleValue,
      status: "active",
      portalActivityAuthorized: false,
      sourceFile: "inscription-ecole",
    })
    .returning({
      id: establishments.id,
      name: establishments.name,
      drenaId: establishments.drenaId,
      regionId: establishments.regionId,
    });

  if (!created) {
    throw badRequest("Impossible d’ajouter l’établissement au référentiel.");
  }

  return created;
}

function cycleMatchesEstablishment(cycle: SchoolCycle, authorizedCycle: string | null): boolean {
  const value = authorizedCycle ?? "";
  if (!value.trim()) return true;
  return cycle === "primaire" ? value.includes("1") : value.includes("2");
}

/** L’établissement doit exister dans le référentiel, appartenir à la DREN, et ne pas avoir déjà ce profil. */
export async function claimOfficialEstablishment(input: {
  establishmentId: string;
  drenaId: string;
  cycle: SchoolCycle;
  exceptUserId?: string;
}) {
  const [establishment] = await db
    .select({
      id: establishments.id,
      name: establishments.name,
      drenaId: establishments.drenaId,
      regionId: establishments.regionId,
      status: establishments.status,
      authorizedCycle: establishments.authorizedCycle,
    })
    .from(establishments)
    .where(eq(establishments.id, input.establishmentId))
    .limit(1);

  if (!establishment || establishment.status !== "active") {
    throw badRequest("Cet établissement ne fait pas partie du référentiel officiel.");
  }

  if (establishment.drenaId !== input.drenaId) {
    throw badRequest("Cet établissement n’appartient pas à la DREN choisie.");
  }

  if (!cycleMatchesEstablishment(input.cycle, establishment.authorizedCycle)) {
    throw badRequest(
      input.cycle === "primaire"
        ? "Cet établissement n’a pas de cycle primaire autorisé."
        : "Cet établissement n’a pas de cycle secondaire autorisé.",
    );
  }

  const roleCode = roleCodeForCycle(input.cycle);
  const [taken] = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(and(eq(userRoles.establishmentId, establishment.id), eq(roles.code, roleCode)))
    .limit(1);

  if (taken && taken.userId !== input.exceptUserId) {
    throw badRequest("Un compte est déjà rattaché à cet établissement pour ce cycle.");
  }

  return establishment;
}

export async function listOfficialEstablishments(drenaId: string) {
  const [directorate] = await db.select({ id: drena.id }).from(drena).where(eq(drena.id, drenaId)).limit(1);
  if (!directorate) throw notFound("DREN introuvable.");

  const rows = await db
    .select({
      id: establishments.id,
      code: establishments.establishmentCode,
      name: establishments.name,
    })
    .from(establishments)
    .where(and(eq(establishments.drenaId, drenaId), eq(establishments.status, "active")))
    .orderBy(establishments.name);

  const claims = await db
    .select({
      establishmentId: userRoles.establishmentId,
      roleCode: roles.code,
    })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .innerJoin(establishments, eq(userRoles.establishmentId, establishments.id))
    .where(
      and(eq(establishments.drenaId, drenaId), inArray(roles.code, [...SCHOOL_HEAD_ROLE_CODES])),
    );

  const primaryTaken = new Set(
    claims.filter((row) => row.roleCode === "school_head_primary").map((row) => row.establishmentId),
  );
  const secondaryTaken = new Set(
    claims.filter((row) => row.roleCode === "school_head_secondary").map((row) => row.establishmentId),
  );

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    primaryAvailable: !primaryTaken.has(row.id),
    secondaryAvailable: !secondaryTaken.has(row.id),
  }));
}

function roleCodeForCycle(cycle: SchoolCycle): "school_head_primary" | "school_head_secondary" {
  return cycle === "secondaire" ? "school_head_secondary" : "school_head_primary";
}

export async function registerSchool(input: {
  email: string;
  fullName: string;
  password: string;
  establishmentName: string;
  drenaId: string;
  cycle: SchoolCycle;
}): Promise<{ matched: boolean; drenaName: string; establishmentName: string }> {
  if (input.password.length < 12) {
    throw badRequest("Le mot de passe doit contenir au moins 12 caractères.");
  }

  const [directorate] = await db
    .select({
      id: drena.id,
      name: drena.name,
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

  const roleCode = roleCodeForCycle(input.cycle);
  const [role] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.code, roleCode))
    .limit(1);

  if (!role) {
    throw badRequest("Rôle établissement introuvable. Contactez la DVS.");
  }

  const establishment = await enrollSchoolEstablishment({
    name: input.establishmentName,
    drenaId: directorate.id,
    regionId: directorate.regionId,
    cycle: input.cycle,
  });
  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(users)
    .values({
      email: input.email.trim().toLowerCase(),
      fullName: input.fullName.trim(),
      passwordHash,
      status: "pending_verification",
    })
    .returning();

  if (!created) {
    throw badRequest("Impossible d’enregistrer l’inscription.");
  }

  await db.insert(userRoles).values({
    userId: created.id,
    roleId: role.id,
    establishmentId: establishment.id,
    drenaId: establishment.drenaId,
    regionId: establishment.regionId,
  });

  await db.insert(schoolRegistrations).values({
    userId: created.id,
    drenaId: establishment.drenaId,
    establishmentId: establishment.id,
    establishmentName: establishment.name,
    cycle: input.cycle,
    status: "pending",
  });

  return { matched: true, drenaName: directorate.name, establishmentName: establishment.name };
}

export async function linkSchoolRegistration(registrationId: string, establishmentId: string) {
  const [registration] = await db
    .select()
    .from(schoolRegistrations)
    .where(eq(schoolRegistrations.id, registrationId))
    .limit(1);

  if (!registration) throw notFound("Demande d’inscription introuvable.");
  if (registration.establishmentId) {
    throw badRequest("Ce compte est déjà rattaché à un établissement du référentiel.");
  }

  const cycle: SchoolCycle = registration.cycle === "secondaire" ? "secondaire" : "primaire";
  const establishment = await claimOfficialEstablishment({
    establishmentId,
    drenaId: registration.drenaId,
    cycle,
    exceptUserId: registration.userId,
  });

  await db
    .update(userRoles)
    .set({
      establishmentId: establishment.id,
      drenaId: establishment.drenaId,
      regionId: establishment.regionId,
    })
    .where(eq(userRoles.userId, registration.userId));

  await db
    .update(schoolRegistrations)
    .set({
      establishmentId: establishment.id,
      establishmentName: establishment.name,
      updatedAt: new Date(),
    })
    .where(eq(schoolRegistrations.id, registration.id));

  return { establishmentName: establishment.name };
}

export async function listSchoolRegistrations(input: {
  page: number;
  pageSize: number;
  drenaId?: string;
}): Promise<{
  data: SchoolRegistrationSummary[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const offset = (input.page - 1) * input.pageSize;
  const filters = input.drenaId ? [eq(schoolRegistrations.drenaId, input.drenaId)] : [];
  const where = filters.length > 0 ? and(...filters) : undefined;

  const rows = await db
    .select({
      id: schoolRegistrations.id,
      userId: schoolRegistrations.userId,
      establishmentName: schoolRegistrations.establishmentName,
      establishmentId: schoolRegistrations.establishmentId,
      drenaId: schoolRegistrations.drenaId,
      cycle: schoolRegistrations.cycle,
      status: schoolRegistrations.status,
      createdAt: schoolRegistrations.createdAt,
      email: users.email,
      fullName: users.fullName,
      userStatus: users.status,
      drenaName: drena.name,
      matchedEstablishmentName: establishments.name,
    })
    .from(schoolRegistrations)
    .innerJoin(users, eq(schoolRegistrations.userId, users.id))
    .innerJoin(drena, eq(schoolRegistrations.drenaId, drena.id))
    .leftJoin(establishments, eq(schoolRegistrations.establishmentId, establishments.id))
    .where(where)
    .orderBy(desc(schoolRegistrations.createdAt))
    .limit(input.pageSize)
    .offset(offset);

  const [totalRow] = await db
    .select({ total: count() })
    .from(schoolRegistrations)
    .where(where);

  const total = Number(totalRow?.total ?? 0);

  return {
    data: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      email: row.email,
      fullName: row.fullName,
      establishmentName: row.establishmentName,
      matchedEstablishmentName: row.matchedEstablishmentName,
      establishmentId: row.establishmentId,
      drenaId: row.drenaId,
      drenaName: row.drenaName,
      cycle: row.cycle,
      status: row.status,
      userStatus: row.userStatus,
      createdAt: row.createdAt,
    })),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}
