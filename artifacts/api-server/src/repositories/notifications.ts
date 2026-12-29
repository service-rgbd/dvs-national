import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import { db, establishments, notifications, roles, userRoles, users } from "@workspace/db";

import type { RequestStatus, WorkflowAction } from "../lib/workflow";
import { REQUEST_STATUS_LABELS } from "../lib/workflow";
import { NATIONAL_ROLE_CODES } from "./user-scope";
import type { SchoolTx } from "./school-email-challenges";

export async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body?: string;
  resourceType?: string;
  resourceId?: string;
}, writer:typeof db|SchoolTx=db): Promise<void> {
  await writer.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
  });
}

export async function notifyRequestTransition(input: {
  action: WorkflowAction;
  requestId: string;
  newStatus: RequestStatus;
  establishmentId: string;
  creatorId?: string | null;
  reason?: string;
}, writer:typeof db|SchoolTx=db): Promise<void> {
  const records:Array<typeof notifications.$inferInsert>=[];
  const [establishment]=await writer.select({name:establishments.name,drenaId:establishments.drenaId}).from(establishments).where(eq(establishments.id,input.establishmentId)).limit(1);
  const name=establishment?.name??"Établissement";
  const statusLabel=REQUEST_STATUS_LABELS[input.newStatus];
  if(input.creatorId){
    const correction=input.newStatus==="returned_for_correction";
    records.push({userId:input.creatorId,type:correction?"request_returned_for_correction":"request_status_changed",title:correction?"Dossier renvoyé pour correction":`Demande ${statusLabel.toLowerCase()}`,body:`Votre demande pour ${name} est désormais « ${statusLabel} ».${input.reason?" Motif : "+input.reason:""}`,resourceType:"request",resourceId:input.requestId});
  }
  const submission=input.action==="submit"||input.action==="resubmit";
  if(submission||input.action==="forward"){
    const eligible=writer.select({id:userRoles.userId}).from(userRoles).innerJoin(roles,eq(userRoles.roleId,roles.id)).where(inArray(roles.code,["drena_manager",...NATIONAL_ROLE_CODES]));
    const assignments=await writer.select({id:users.id,code:roles.code,region:userRoles.regionId,dren:userRoles.drenaId,dden:userRoles.ddenaId,school:userRoles.establishmentId}).from(users).innerJoin(userRoles,eq(users.id,userRoles.userId)).innerJoin(roles,eq(roles.id,userRoles.roleId)).where(and(eq(users.status,"active"),inArray(users.id,eligible)));
    const group=new Map<string,typeof assignments>();
    for(const row of assignments){const list=group.get(row.id)??[];list.push(row);group.set(row.id,list);}
    for(const [userId,rows] of group){
      if(userId===input.creatorId)continue;
      const national=rows.every(r=>(r.code==="dvs_director"||r.code==="dvs_staff")&&!r.region&&!r.dren&&!r.dden&&!r.school);
      const drena=Boolean(establishment?.drenaId)&&rows.every(r=>r.code==="drena_manager"&&r.dren===establishment?.drenaId&&!r.dden&&!r.school);
      if(submission&&drena)records.push({userId,type:"request_submitted",title:"Nouvelle demande à analyser",body:`${name} a soumis une demande d'autorisation.`,resourceType:"request",resourceId:input.requestId});
      else if(national)records.push({userId,type:submission?"request_submitted_dvs":"request_forwarded",title:submission?"Nouvelle sortie soumise":"Demande transmise par la DREN",body:submission?`Une demande de ${name} est en attente d’analyse DREN.`:`Demande de ${name} en attente de décision DVS.`,resourceType:"request",resourceId:input.requestId});
    }
  }
  if(records.length)await writer.insert(notifications).values(records);

}

export async function listNotifications(userId: string, unreadOnly = false) {
  const condition = unreadOnly
    ? and(eq(notifications.userId, userId), eq(notifications.isRead, false),isNull(notifications.archiveBatchId))
    : and(eq(notifications.userId, userId),isNull(notifications.archiveBatchId));

  return db
    .select()
    .from(notifications)
    .where(condition)
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId),isNull(notifications.archiveBatchId)))
    .returning();

  return updated ?? null;
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false),isNull(notifications.archiveBatchId)));

  return rows.length;
}
