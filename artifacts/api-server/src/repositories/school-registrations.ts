import { and, count, desc, eq, ilike } from "drizzle-orm";

import {
  db,
  drena,
  establishments,
  roles,
  schoolRegistrations,
  userRoles,
  users,
} from "@workspace/db";

import { badRequest } from "../lib/errors";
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

function normalizeName(value: string): string {
  return value
    .toLocaleLowerCase("fr")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function matchEstablishment(drenaId: string, establishmentName: string) {
  const needle = establishmentName.trim();
  const rows = await db
    .select({
      id: establishments.id,
      name: establishments.name,
      drenaId: establishments.drenaId,
      regionId: establishments.regionId,
    })
    .from(establishments)
    .where(and(eq(establishments.drenaId, drenaId), ilike(establishments.name, `%${needle}%`)))
    .limit(12);

  if (rows.length === 1) return rows[0]!;

  const normalized = normalizeName(needle);
  const exact = rows.filter((row) => normalizeName(row.name) === normalized);
  if (exact.length === 1) return exact[0]!;
  return null;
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
}): Promise<{ matched: boolean; drenaName: string }> {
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

  const matched = await matchEstablishment(directorate.id, input.establishmentName);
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
    establishmentId: matched?.id ?? null,
    drenaId: directorate.id,
    regionId: matched?.regionId ?? directorate.regionId,
  });

  await db.insert(schoolRegistrations).values({
    userId: created.id,
    drenaId: directorate.id,
    establishmentId: matched?.id ?? null,
    establishmentName: input.establishmentName.trim(),
    cycle: input.cycle,
    status: "pending",
  });

  return { matched: Boolean(matched), drenaName: directorate.name };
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
