import { eq } from "drizzle-orm";
import { db, roles, users, userRoles } from "@workspace/db";
import { forbidden, notFound } from "../lib/errors";
import { canManageDvsAccounts, isExclusiveStaff, type DvsAccountAuthority } from "../lib/dvs-account-policy";
import type { SchoolTx } from "./school-email-challenges";
type Connection = typeof db | SchoolTx;
export async function accountAssignments(connection:Connection,userId:string) {
  return connection.select({code:roles.code,region:userRoles.regionId,dren:userRoles.drenaId,dden:userRoles.ddenaId,school:userRoles.establishmentId})
    .from(userRoles).innerJoin(roles,eq(userRoles.roleId,roles.id)).where(eq(userRoles.userId,userId));
}
export async function assertDvsAccountAuthority(connection:Connection,userId:string,authority:DvsAccountAuthority,lock=false) {
  const query=connection.select({status:users.status,authorized:users.canReviewSchoolRegistrations}).from(users).where(eq(users.id,userId)).limit(1);
  const [actor]=await (lock?query.for("update"):query);
  const assignments=await accountAssignments(connection,userId);
  if(!actor||!canManageDvsAccounts(actor.status,assignments,actor.authorized,authority))
    throw forbidden(authority==="director"?"Action réservée à l’administrateur principal DVS.":authority==="school"?"Seul un collaborateur DVS autorisé peut gérer les comptes école.":"Périmètre DVS national requis.");
}
export async function lockExclusiveStaff(tx:SchoolTx,userId:string) {
  const [member]=await tx.select({id:users.id,status:users.status,authorized:users.canReviewSchoolRegistrations}).from(users).where(eq(users.id,userId)).for("update");
  if(!member||!isExclusiveStaff(await accountAssignments(tx,userId)))throw notFound("Collaborateur DVS introuvable ou affectation incompatible.");
  return member;
}
