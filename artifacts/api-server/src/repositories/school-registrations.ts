import { and, count, desc, eq, gt, gte, inArray, lte, notExists } from "drizzle-orm";

import {
  db,
  drena,
  establishments,
  localities,
  notifications,
  roles,
  schoolRegistrations,
  userRoles,
  users,
} from "@workspace/db";

import { badRequest, forbidden, notFound } from "../lib/errors";
import { hashPassword, verifyPasswordOrDummy, type AuthenticatedUser } from "./auth";
import { writeAuditLog } from "../lib/audit";
import { effectiveRegistrationStatus, normalizedEmail, REGISTRATION_TTL_MS } from "../lib/school-email-policy";
import { verifySchoolEmailCode, type SchoolTx } from "./school-email-challenges";
import { getUserScope } from "./user-scope";
import { registrationListScope } from "../lib/scope-policy";
import { assertDvsAccountAuthority, lockExclusiveStaff } from "./dvs-account-access";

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
  emailVerifiedAt: Date | null;
  expiresAt: Date | null;
};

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
}, connection: typeof db | SchoolTx = db) {
  const name = input.name.trim();
  const needle = normalizeName(name);
  const directory = await connection
    .select({
      id: establishments.id,
      name: establishments.name,
      code: establishments.establishmentCode,
      status: establishments.status,
    })
    .from(establishments)
    .where(eq(establishments.drenaId, input.drenaId));

  const already = directory.find(
    (row) => row.status === "active" && normalizeName(row.name) === needle,
  );
  if (already) {
    return claimOfficialEstablishment({
      establishmentId: already.id,
      drenaId: input.drenaId,
      cycle: input.cycle,
      exceptUserId: input.exceptUserId,
    }, connection);
  }

  const places = await connection
    .select({ id: localities.id, name: localities.name })
    .from(localities)
    .where(eq(localities.drenaId, input.drenaId));

  const locality = places
    .map((place) => ({ place, key: normalizeName(place.name) }))
    .filter((item) => item.key.length >= 4 && needle.includes(item.key))
    .sort((left, right) => right.key.length - left.key.length)[0]?.place;

  const chosen = locality;
  if (!chosen) {
    throw badRequest("Localité non identifiée. Rattachez l’école à un établissement officiel avant activation.");
  }

  const usedCodes = new Set(directory.map((row) => row.code));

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
  const [created] = await connection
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
}, connection: typeof db | SchoolTx = db) {
  const [establishment] = await connection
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
  const [taken] = await connection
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

function roleCodeForCycle(cycle: SchoolCycle): "school_head_primary" | "school_head_secondary" {
  return cycle === "secondaire" ? "school_head_secondary" : "school_head_primary";
}

async function notifyRegistrationReviewers(tx:SchoolTx,registrationId:string,kind:"submitted"|"expiring"="submitted",since?:Date) {
  // Resolve all assignments for active users; deny mixed/scoped national identities.
  const candidates=tx.select({id:userRoles.userId}).from(userRoles).innerJoin(roles,eq(userRoles.roleId,roles.id)).where(inArray(roles.code,["dvs_director","dvs_staff"]));
  const rows=await tx.select({id:users.id,authorized:users.canReviewSchoolRegistrations,role:roles.code,region:userRoles.regionId,dren:userRoles.drenaId,dden:userRoles.ddenaId,school:userRoles.establishmentId})
    .from(users).innerJoin(userRoles,eq(users.id,userRoles.userId)).innerJoin(roles,eq(userRoles.roleId,roles.id)).where(and(eq(users.status,"active"),inArray(users.id,candidates)));
  const groups=new Map<string,typeof rows>();
  for(const row of rows){const list=groups.get(row.id)??[];list.push(row);groups.set(row.id,list);}
  const ids=new Set<string>();
  for(const [id,assignments] of groups){
    if(!assignments.every(item=>["dvs_director","dvs_staff"].includes(item.role)&&!item.region&&!item.dren&&!item.dden&&!item.school))continue;
    if(assignments.some(row=>row.role==="dvs_director"||(row.role==="dvs_staff"&&row.authorized)))ids.add(id);
  }
  const type="school_registration_"+kind;
  if(since&&ids.size){
    const seen=await tx.select({id:notifications.userId}).from(notifications).where(and(eq(notifications.resourceId,registrationId),eq(notifications.type,type),gte(notifications.createdAt,since),inArray(notifications.userId,[...ids])));
    for(const item of seen)ids.delete(item.id);
  }
  if(ids.size)await tx.insert(notifications).values([...ids].map(userId=>({userId,type,title:kind==="submitted"?"Nouvelle inscription scolaire":"Inscription bientôt expirée",body:kind==="submitted"?"Une demande vérifiée attend une décision DVS (48 h).":"Une demande vérifiée expire dans moins de 6 heures.",resourceType:"school_registration",resourceId:registrationId})));

}

export async function registerSchool(input:{
  email:string;fullName:string;password:string;establishmentName:string;drenaId:string;cycle:SchoolCycle;verificationCode:string;
}):Promise<{matched:boolean;drenaName:string;establishmentName:string}> {
  const email=normalizedEmail(input.email);
  const result=await db.transaction(async(tx)=>{
    if(!(await verifySchoolEmailCode(tx,email,input.verificationCode)))return null;
    const now=new Date();
    const [directorate]=await tx.select({id:drena.id,name:drena.name,regionId:drena.regionId}).from(drena).where(eq(drena.id,input.drenaId)).limit(1);
    if(!directorate)throw badRequest("DREN introuvable.");
    const [existing]=await tx.select().from(users).where(eq(users.email,email)).for("update");
    const [role]=await tx.select({id:roles.id}).from(roles).where(eq(roles.code,roleCodeForCycle(input.cycle))).limit(1);
    if(!role)throw badRequest("Rôle établissement introuvable. Contactez la DVS.");
    let registrationId:string;
    const expiresAt=new Date(now.getTime()+REGISTRATION_TTL_MS);
    if(existing){
      const [previous]=await tx.select().from(schoolRegistrations).where(eq(schoolRegistrations.userId,existing.id)).orderBy(desc(schoolRegistrations.createdAt)).limit(1).for("update");
      if(!previous||existing.status!=="pending_verification"||!["expired","email_unverified"].includes(effectiveRegistrationStatus(previous,now))
        ||previous.drenaId!==input.drenaId||previous.cycle!==input.cycle||normalizeName(previous.establishmentName)!==normalizeName(input.establishmentName)
        ||!(await verifyPasswordOrDummy(input.password,existing.passwordHash))) throw badRequest("Demande déjà enregistrée ou renseignements incompatibles. Contactez la DVS.");
      const assignments=await tx.select().from(userRoles).where(eq(userRoles.userId,existing.id));
      if(assignments.length!==1||assignments[0]?.roleId!==role.id)throw badRequest("Rattachement à vérifier par la DVS.");
      await tx.update(schoolRegistrations).set({status:"pending",emailVerifiedAt:now,expiresAt,updatedAt:now}).where(eq(schoolRegistrations.id,previous.id));
      registrationId=previous.id;
      await writeAuditLog({userId:existing.id,action:"school_registration.renew",entityType:"school_registration",entityId:registrationId},tx);
    }else{
      const [created]=await tx.insert(users).values({email,fullName:input.fullName.trim(),passwordHash:await hashPassword(input.password),status:"pending_verification"}).returning({id:users.id});
      if(!created)throw badRequest("Impossible d’enregistrer la demande.");
      // No public school creation, no assignment to an existing school until approval.
      await tx.insert(userRoles).values({userId:created.id,roleId:role.id,establishmentId:null,drenaId:directorate.id,regionId:directorate.regionId});
      const [registration]=await tx.insert(schoolRegistrations).values({userId:created.id,drenaId:directorate.id,establishmentId:null,establishmentName:input.establishmentName.trim(),cycle:input.cycle,status:"pending",emailVerifiedAt:now,expiresAt}).returning({id:schoolRegistrations.id});
      if(!registration)throw badRequest("Impossible d’enregistrer la demande.");
      registrationId=registration.id;
      await writeAuditLog({userId:created.id,action:"school_registration.submit",entityType:"school_registration",entityId:registrationId},tx);
    }
    await notifyRegistrationReviewers(tx,registrationId);
    return {matched:false,drenaName:directorate.name,establishmentName:input.establishmentName.trim()};
  });
  if(!result)throw badRequest("Code invalide, expiré ou limite atteinte.","EMAIL_CODE_INVALID");
  return result;
}

export async function listSchoolRegistrations(input: {
  page: number;
  pageSize: number;
  drenaId?: string;
  nationalUnfiltered?: boolean;
  registrationId?: string;
}): Promise<{
  data: SchoolRegistrationSummary[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}> {
  const offset = (input.page - 1) * input.pageSize;
  if (!input.nationalUnfiltered && !input.drenaId) {
    return {
      data: [],
      pagination: {
        page: input.page,
        pageSize: input.pageSize,
        total: 0,
        totalPages: 0,
      },
    };
  }
  const filters = input.drenaId ? [eq(schoolRegistrations.drenaId, input.drenaId)] : [];
  if(input.registrationId)filters.push(eq(schoolRegistrations.id,input.registrationId));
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
      emailVerifiedAt: schoolRegistrations.emailVerifiedAt,
      expiresAt: schoolRegistrations.expiresAt,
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
      status: effectiveRegistrationStatus(row,new Date()),
      userStatus: row.userStatus,
      createdAt: row.createdAt,
      emailVerifiedAt: row.emailVerifiedAt,
      expiresAt: row.expiresAt,
    })),
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
    },
  };
}

/** L’administrateur valide toujours. Un collaborateur DVS seulement si ce compte a reçu le droit. */
export async function actorCanReviewSchoolRegistrations(actor: AuthenticatedUser): Promise<boolean> {
  if(actor.status!=="active"||registrationListScope(await getUserScope(actor)).mode!=="all")return false;
  const codes = new Set(actor.roles.map((role) => role.code));
  if (codes.has("dvs_director")) return true;
  if (!codes.has("dvs_staff")) return false;

  const [row] = await db
    .select({ canReviewSchoolRegistrations: users.canReviewSchoolRegistrations })
    .from(users)
    .where(eq(users.id, actor.id))
    .limit(1);

  return row?.canReviewSchoolRegistrations === true;
}

export async function getSchoolRegistrationForUser(userId:string){
  const [row]=await db.select().from(schoolRegistrations).where(eq(schoolRegistrations.userId,userId)).orderBy(desc(schoolRegistrations.createdAt)).limit(1);
  return row??null;
}

/** Approval locks request and account; creation, assignment, status and audit commit together. */
export async function approveSchoolRegistration(actor:AuthenticatedUser,userId:string):Promise<void>{
  if(!(await actorCanReviewSchoolRegistrations(actor)))throw forbidden("Validation réservée aux agents DVS autorisés.");
  await db.transaction(async(tx)=>{
    const [reviewer]=await tx.select({status:users.status,authorized:users.canReviewSchoolRegistrations}).from(users).where(eq(users.id,actor.id)).for("update");
    const reviewerRoles=await tx.select({code:roles.code,region:userRoles.regionId,dren:userRoles.drenaId,dden:userRoles.ddenaId,school:userRoles.establishmentId}).from(userRoles).innerJoin(roles,eq(roles.id,userRoles.roleId)).where(eq(userRoles.userId,actor.id));
    if(!reviewer||reviewer.status!=="active"||!reviewerRoles.length||!reviewerRoles.every(r=>["dvs_director","dvs_staff"].includes(r.code)&&!r.region&&!r.dren&&!r.dden&&!r.school)||!(reviewerRoles.some(r=>r.code==="dvs_director")||reviewer.authorized))throw forbidden("Autorisation de validation révoquée.");
    const [account]=await tx.select().from(users).where(eq(users.id,userId)).for("update");
    const [registration]=await tx.select().from(schoolRegistrations).where(eq(schoolRegistrations.userId,userId)).orderBy(desc(schoolRegistrations.createdAt)).limit(1).for("update");
    const now=new Date();
    if(!account||account.status!=="pending_verification"||!registration||effectiveRegistrationStatus(registration,now)!=="pending")throw badRequest("Demande expirée, non vérifiée ou déjà traitée. Une nouvelle vérification est requise.");
    const [directorate]=await tx.select({id:drena.id,regionId:drena.regionId}).from(drena).where(eq(drena.id,registration.drenaId)).for("update");
    if(!directorate)throw badRequest("DREN introuvable.");
    const cycle:SchoolCycle=registration.cycle==="secondaire"?"secondaire":"primaire";
    const assignments=await tx.select({id:userRoles.id,code:roles.code,school:userRoles.establishmentId,dren:userRoles.drenaId,region:userRoles.regionId}).from(userRoles).innerJoin(roles,eq(userRoles.roleId,roles.id)).where(eq(userRoles.userId,userId));
    if(assignments.length!==1||assignments[0]?.code!==roleCodeForCycle(cycle)||assignments[0]?.dren!==directorate.id||assignments[0]?.region!==directorate.regionId||assignments[0]?.school!==registration.establishmentId)throw badRequest("Rattachement incohérent. Vérification manuelle requise.");
    const establishment=registration.establishmentId
      ? await claimOfficialEstablishment({establishmentId:registration.establishmentId,drenaId:directorate.id,cycle,exceptUserId:userId},tx)
      : await enrollSchoolEstablishment({name:registration.establishmentName,drenaId:directorate.id,regionId:directorate.regionId,cycle,exceptUserId:userId},tx);
    const acceptedAt=new Date();
    if(!registration.expiresAt||registration.expiresAt<=acceptedAt)throw badRequest("Demande expirée.");
    await tx.update(userRoles).set({establishmentId:establishment.id,drenaId:establishment.drenaId,regionId:establishment.regionId}).where(eq(userRoles.id,assignments[0]!.id));
    await tx.update(schoolRegistrations).set({establishmentId:establishment.id,establishmentName:establishment.name,status:"active",reviewedAt:acceptedAt,reviewedBy:actor.id,updatedAt:acceptedAt}).where(eq(schoolRegistrations.id,registration.id));
    await tx.update(users).set({status:"active",updatedAt:acceptedAt}).where(eq(users.id,userId));
    await writeAuditLog({userId:actor.id,action:"school_registration.approve",entityType:"school_registration",entityId:registration.id,previousValues:{status:"pending"},newValues:{status:"active"}},tx);
    await tx.insert(notifications).values({userId,type:"school_registration_approved",title:"Inscription validée",body:"Votre compte établissement est actif.",resourceType:"school_registration",resourceId:registration.id});
  });
}

export async function setStaffRegistrationReview(
  actor: AuthenticatedUser,
  userId: string,
  authorized: boolean,
): Promise<{ id: string; canReviewSchoolRegistrations: boolean }> {
  return db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,"director",true);
    if(actor.id===userId)throw forbidden("Impossible de modifier vos propres autorisations.");
    const staff=await lockExclusiveStaff(tx,userId);
    if(authorized&&staff.status!=="active")throw badRequest("Activez le collaborateur avant de lui attribuer ce droit.");
    if(staff.authorized!==authorized){
      await tx.update(users).set({canReviewSchoolRegistrations:authorized,updatedAt:new Date()}).where(eq(users.id,userId));
      await writeAuditLog({userId:actor.id,action:"account.staff.registration_review",entityType:"user",entityId:userId,previousValues:{canReviewSchoolRegistrations:staff.authorized},newValues:{canReviewSchoolRegistrations:authorized}},tx);
    }
    return {id:userId,canReviewSchoolRegistrations:authorized};
  });
}


/** Time check is enforced at approval even if this maintenance job is delayed. */
export async function runSchoolRegistrationDeadlines(){
  const now=new Date();
  await db.update(schoolRegistrations).set({status:"expired",updatedAt:now}).where(and(eq(schoolRegistrations.status,"pending"),lte(schoolRegistrations.expiresAt,now)));
  const soon=await db.select({id:schoolRegistrations.id}).from(schoolRegistrations).where(and(eq(schoolRegistrations.status,"pending"),gt(schoolRegistrations.expiresAt,now),lte(schoolRegistrations.expiresAt,new Date(now.getTime()+6*60*60_000)),notExists(db.select({id:notifications.id}).from(notifications).where(and(eq(notifications.resourceId,schoolRegistrations.id),eq(notifications.type,"school_registration_expiring"),gte(notifications.createdAt,schoolRegistrations.emailVerifiedAt)))))).limit(100);
  for(const item of soon)await db.transaction(async(tx)=>{
    const [row]=await tx.select().from(schoolRegistrations).where(eq(schoolRegistrations.id,item.id)).for("update");
    const at=new Date();
    if(!row||effectiveRegistrationStatus(row,at)!=="pending"||!row.emailVerifiedAt||!row.expiresAt||row.expiresAt.getTime()-at.getTime()>6*60*60_000)return;
    await notifyRegistrationReviewers(tx,row.id,"expiring",row.emailVerifiedAt);
  });
}
