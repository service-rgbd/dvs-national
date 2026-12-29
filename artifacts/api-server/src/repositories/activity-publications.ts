import { and, desc, eq, gte, isNotNull, isNull, sql } from 'drizzle-orm';
import { activities, activityPublications, db, establishments, requests } from '@workspace/db';
import { canManageActivityPublication } from '../lib/activity-publication-policy';
import { writeAuditLog } from '../lib/audit';
import { badRequest, forbidden, notFound } from '../lib/errors';
import type { AuthenticatedUser } from './auth';
import { getUserScope } from './user-scope';
import { assertEstablishmentInScope } from './establishment-access';

/** A valid, current matching administrative decision AND an independent public opt-in. */
export function publicActivityPublicationCondition() {
  return and(
    isNull(activities.archiveBatchId),
    isNull(requests.archiveBatchId),
    eq(requests.activityId, activities.id),
    eq(requests.establishmentId, activities.establishmentId),
    eq(requests.status, 'approved'),
    eq(establishments.status, 'active'),
    isNotNull(activities.submittedAt),
    isNotNull(activityPublications.publishedAt),
    gte(activityPublications.publishedAt, sql<Date>`coalesce(${requests.decidedAt}, ${requests.updatedAt})`),
  );
}
async function authorizedScope(user: AuthenticatedUser) {
  const scope = await getUserScope(user);
  if (!canManageActivityPublication(scope)) throw forbidden('Publication réservée à la direction et au staff DVS.');
  return scope;
}
export async function getActivityPublicationStatus(user: AuthenticatedUser, id: string) {
  const scope = await authorizedScope(user);
  const [activity] = await db.select({ establishmentId:activities.establishmentId,submittedAt:activities.submittedAt,status:establishments.status }).from(activities).innerJoin(establishments,eq(activities.establishmentId,establishments.id)).where(and(eq(activities.id,id),isNull(activities.archiveBatchId))).limit(1);
  if(!activity) throw notFound('Activité introuvable.');
  await assertEstablishmentInScope(scope,activity.establishmentId);
  const [approved] = await db.select({id:requests.id}).from(requests).where(and(isNull(requests.archiveBatchId),eq(requests.activityId,id),eq(requests.establishmentId,activity.establishmentId),eq(requests.status,'approved'))).limit(1);
  const [published] = await db.select({publishedAt:activityPublications.publishedAt}).from(activities)
    .innerJoin(establishments,eq(activities.establishmentId,establishments.id))
    .innerJoin(activityPublications,eq(activityPublications.activityId,activities.id))
    .innerJoin(requests,eq(activityPublications.requestId,requests.id))
    .where(and(eq(activities.id,id),publicActivityPublicationCondition())).limit(1);
  return { published:Boolean(published?.publishedAt), eligible:Boolean(approved && activity.submittedAt && activity.status==='active'), publishedAt:published?.publishedAt?.toISOString()??null };
}
export async function setActivityPublication(user: AuthenticatedUser, id: string, published: boolean) {
  const scope = await authorizedScope(user);
  await db.transaction(async tx=>{
    const [activity] = await tx.select({establishmentId:activities.establishmentId,submittedAt:activities.submittedAt}).from(activities).where(and(eq(activities.id,id),isNull(activities.archiveBatchId))).for('update').limit(1);
    if(!activity) throw notFound('Activité introuvable.');
    await assertEstablishmentInScope(scope,activity.establishmentId);
    const [school] = await tx.select({status:establishments.status}).from(establishments).where(eq(establishments.id,activity.establishmentId)).for('update').limit(1);
    const [previous] = await tx.select().from(activityPublications).where(eq(activityPublications.activityId,id)).limit(1);
    let requestId:string|null=null;
    if(published) {
      const [approval] = await tx.select({id:requests.id,decidedAt:requests.decidedAt,updatedAt:requests.updatedAt}).from(requests)
        .where(and(isNull(requests.archiveBatchId),eq(requests.activityId,id),eq(requests.establishmentId,activity.establishmentId),eq(requests.status,'approved')))
        .orderBy(desc(requests.decidedAt),desc(requests.updatedAt),desc(requests.id)).for('update').limit(1);
      if(!approval || !activity.submittedAt || school?.status!=='active') throw badRequest('La publication exige une activité soumise, un établissement actif et une demande validée.');
      requestId=approval.id;
      if(previous?.requestId===requestId && previous.publishedAt && previous.publishedAt >= (approval.decidedAt??approval.updatedAt)) return;
    } else if(!previous?.publishedAt) return;
    const values={requestId,publishedAt:published?sql<Date>`clock_timestamp()`:null,changedBy:user.id,updatedAt:sql<Date>`now()`};
    await tx.insert(activityPublications).values({activityId:id,...values}).onConflictDoUpdate({target:activityPublications.activityId,set:values});
    await writeAuditLog({userId:user.id,action:published?'activity.publication.publish':'activity.publication.unpublish',entityType:'activity',entityId:id,previousValues:{publishedAt:previous?.publishedAt?.toISOString()??null},newValues:{published,requestId}},tx);
  });
  return getActivityPublicationStatus(user,id);
}
