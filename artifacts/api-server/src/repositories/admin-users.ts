import { and, count, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { auditLogs, db, drena, establishments, regions, roles, sessions, userRoles, users } from "@workspace/db";

import { writeAuditLog } from "../lib/audit";
import { validStaffInitialPassword } from "../lib/dvs-account-policy";
import { accountAssignments, assertDvsAccountAuthority, lockExclusiveStaff } from "./dvs-account-access";
import { badRequest, forbidden, notFound } from "../lib/errors";
import type { AuthenticatedUser } from "./auth";
import { findUserByEmail, hashPassword } from "./auth";
import {
  approveSchoolRegistration,
  claimOfficialEstablishment,
  getSchoolRegistrationForUser,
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

const MANAGED_ACCOUNT_ROLE_CODES = [...SCHOOL_HEAD_ROLE_CODES, "drena_manager", "dvs_staff"] as const;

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

export async function listAdminUsers(actor: AuthenticatedUser, input: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ data: AdminUserSummary[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }> {
  await assertDvsAccountAuthority(db, actor.id, "national");
  const isDirector=(await accountAssignments(db, actor.id)).some(role=>role.code==="dvs_director");
  const visibleRoles=MANAGED_ACCOUNT_ROLE_CODES.filter(code=>isDirector||code!=="dvs_staff");
  const offset = (input.page - 1) * input.pageSize;
  const managedRoleRows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(inArray(roles.code, visibleRoles));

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

async function createStaffAccount(actor:AuthenticatedUser,input:{email:string;fullName:string;password:string;establishmentId?:string|null;drenaId?:string|null}):Promise<AdminUserSummary>{
  await assertDvsAccountAuthority(db,actor.id,"director");
  if(input.establishmentId||input.drenaId)throw badRequest("Un collaborateur DVS national ne peut pas être rattaché à une école ou à une DREN.");
  if(!validStaffInitialPassword(input.password))throw badRequest("Mot de passe staff : au moins 16 caractères, une majuscule, une minuscule et un chiffre (72 octets maximum).");
  const email=input.email.trim().toLowerCase();
  const fullName=input.fullName.trim();
  if(fullName.length<2)throw badRequest("Nom du titulaire requis.");
  const passwordHash=await hashPassword(input.password);
  const id=await db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,"director",true);
    const [role]=await tx.select({id:roles.id}).from(roles).where(eq(roles.code,"dvs_staff")).limit(1);
    if(!role)throw badRequest("Rôle collaborateur DVS introuvable.");
    const [created]=await tx.insert(users).values({email,fullName,passwordHash,status:"inactive",canReviewSchoolRegistrations:false}).onConflictDoNothing({target:users.email}).returning({id:users.id});
    if(!created)throw badRequest("Un compte existe déjà avec cet e-mail.");
    await tx.insert(userRoles).values({userId:created.id,roleId:role.id,grantedBy:actor.id});
    await writeAuditLog({userId:actor.id,action:"account.staff.create",entityType:"user",entityId:created.id,newValues:{role:"dvs_staff",status:"inactive",canReviewSchoolRegistrations:false}},tx);
    return created.id;
  });
  const summary=await getAdminUserById(id);
  if(!summary)throw notFound("Compte créé mais introuvable.");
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
  if (input.roleCode === "dvs_staff") return createStaffAccount(actor,input);
  await assertDvsAccountAuthority(db,actor.id,"national");
  if (input.roleCode === "drena_manager") {
    return createDrenaManagerAccount(actor, input);
  }

  if (!isSchoolHeadRoleCode(input.roleCode)) {
    throw badRequest("Seuls les rôles directeur, fondateur ou responsable DREN peuvent être créés.");
  }

  await assertDvsAccountAuthority(db,actor.id,"school");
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

  const email=input.email.trim().toLowerCase(),fullName=input.fullName.trim();
  if(fullName.length<2)throw badRequest("Nom du titulaire requis.");
  const passwordHash=await hashPassword(input.password);
  const createdId=await db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,"school",true);
    await tx.select({id:drena.id}).from(drena).where(eq(drena.id,establishment.drenaId)).for("update");
    const official=await claimOfficialEstablishment({
      establishmentId:establishment.id,drenaId:establishment.drenaId,cycle:input.roleCode==="school_head_secondary"?"secondaire":"primaire",
    },tx);
    const [role]=await tx.select({id:roles.id}).from(roles).where(eq(roles.code,input.roleCode)).limit(1);
    if(!role)throw badRequest("Rôle introuvable.");
    const [created]=await tx.insert(users).values({email,fullName,passwordHash,status:"active"}).onConflictDoNothing({target:users.email}).returning({id:users.id});
    if(!created)throw badRequest("Un compte existe déjà avec cet e-mail.");
    await tx.insert(userRoles).values({userId:created.id,roleId:role.id,establishmentId:official.id,drenaId:official.drenaId,regionId:official.regionId,grantedBy:actor.id});
    await writeAuditLog({userId:actor.id,action:"account.school.create",entityType:"user",entityId:created.id,newValues:{role:input.roleCode,status:"active",establishmentId:official.id}},tx);
    return created.id;
  });

  const summary = await getAdminUserById(createdId);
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
  await assertDvsAccountAuthority(db,actor.id,"national");
  const existing=await getAdminUserById(userId);
  if(!existing)throw notFound("Compte introuvable.");
  const authority=existing.roleCode==="dvs_staff"?"director":isSchoolHeadRoleCode(existing.roleCode)?"school":"national";
  await assertDvsAccountAuthority(db,actor.id,authority);
  if(userId===actor.id)throw forbidden("Vous ne pouvez pas modifier votre propre compte.");
  if(input.status==="active"&&isSchoolHeadRoleCode(existing.roleCode)){
    const registration=await getSchoolRegistrationForUser(userId);
    if(registration&&registration.status!=="active"){
      await approveSchoolRegistration(actor,userId);
      const approved=await getAdminUserById(userId);
      if(!approved)throw notFound("Compte introuvable.");
      return approved;
    }
  }
  await db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,authority,true);
    const [target]=await tx.select({status:users.status,authorized:users.canReviewSchoolRegistrations}).from(users).where(eq(users.id,userId)).for("update");
    if(!target)throw notFound("Compte introuvable.");
    const assigned=await accountAssignments(tx,userId);
    if(assigned.length!==1||assigned[0]?.code!==existing.roleCode)throw forbidden("Affectations incompatibles : vérification administrative requise.");
    if(existing.roleCode==="dvs_staff")await lockExclusiveStaff(tx,userId);
    if(input.status==="active"&&isSchoolHeadRoleCode(existing.roleCode)){
      if(target.status==="pending_verification")throw forbidden("Une demande d’inscription vérifiée est requise.");
      if(!assigned[0]?.school)throw badRequest("Rattachez ce compte à un établissement du référentiel avant de l’activer.");
    }
    if(target.status===input.status)return;
    // Une suspension retire aussi le droit individuel ; sa réattribution est explicite.
    const clearReview=existing.roleCode==="dvs_staff"&&input.status==="inactive";
    await tx.update(users).set({status:input.status,updatedAt:new Date(),...(clearReview?{canReviewSchoolRegistrations:false}:{})}).where(eq(users.id,userId));
    if(input.status==="inactive"||existing.roleCode==="dvs_staff")await tx.delete(sessions).where(eq(sessions.userId,userId));
    await writeAuditLog({userId:actor.id,action:existing.roleCode==="dvs_staff"?(input.status==="inactive"?"account.staff.suspend":"account.staff.activate"):(input.status==="inactive"?"account.suspend":"account.activate"),entityType:"user",entityId:userId,previousValues:{status:target.status,canReviewSchoolRegistrations:target.authorized},newValues:{status:input.status,...(clearReview?{canReviewSchoolRegistrations:false}:{})}},tx);
  });
  const updated=await getAdminUserById(userId);
  if(!updated)throw notFound("Compte introuvable.");
  return updated;
}


/** Only named staff-management events; never return raw audit JSON or credentials. */
export async function listStaffAudit(actor:AuthenticatedUser) {
  await assertDvsAccountAuthority(db,actor.id,"director");
  const operator=alias(users,"staff_audit_operator");
  const target=alias(users,"staff_audit_target");
  const rows=await db.select({id:auditLogs.id,action:auditLogs.action,at:auditLogs.createdAt,actor:operator.fullName,target:target.fullName,newValues:auditLogs.newValues})
    .from(auditLogs).leftJoin(operator,eq(auditLogs.userId,operator.id)).leftJoin(target,eq(auditLogs.entityId,target.id))
    .where(and(eq(auditLogs.entityType,"user"),inArray(auditLogs.action,["account.staff.create","account.staff.activate","account.staff.suspend","account.staff.registration_review"])))
    .orderBy(desc(auditLogs.createdAt),desc(auditLogs.id)).limit(30);
  return {events:rows.map(row=>({id:row.id,action:row.action,at:row.at.toISOString(),actor:row.actor??"Compte indisponible",target:row.target??"Compte indisponible",
    ...(row.action==="account.staff.registration_review"?{authorized:Boolean(row.newValues&&typeof row.newValues==="object"&&"canReviewSchoolRegistrations" in row.newValues&&row.newValues.canReviewSchoolRegistrations===true)}:{})})),limit:30};
}
