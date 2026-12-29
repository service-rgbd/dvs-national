import { and, eq, gt, gte, inArray, isNull, lt, lte, or } from "drizzle-orm";
import { db, notifications, pushSubscriptions, pushDeliveries, sessions, users } from "@workspace/db";
import { ApiError } from "../lib/errors";
import { isAllowedPushEndpoint, PUSH_TYPES, pushMessage, pushActivationMessage } from "../lib/push-policy";
import { getAuthenticatedUser } from "./auth";
import { getRequestById } from "./requests";
import { actorCanReviewSchoolRegistrations } from "./school-registrations";
import { sendNotification } from "web-push";

function settings(){
  const subject=process.env.PNIGVS_VAPID_SUBJECT;
  const publicKey=process.env.PNIGVS_VAPID_PUBLIC_KEY;
  const privateKey=process.env.PNIGVS_VAPID_PRIVATE_KEY;
  return subject&&publicKey&&privateKey?{subject,publicKey,privateKey}:null;
}
export function publicPushSettings(){const cfg=settings();return {available:Boolean(cfg),publicKey:cfg?.publicKey??null};}

export async function savePushSubscription(userId:string,sessionId:string,input:{endpoint:string;keys:{p256dh:string;auth:string}}){
  const cfg=settings();
  if(!cfg)throw new ApiError(503,"PUSH_UNAVAILABLE","Notifications PWA non configurées.");
  if(!isAllowedPushEndpoint(input.endpoint)||Buffer.from(input.keys.p256dh,"base64url").length!==65||Buffer.from(input.keys.auth,"base64url").length!==16)throw new ApiError(400,"INVALID_PUSH_SUBSCRIPTION","Abonnement invalide.");
  const activated=await db.transaction(async(tx)=>{
    const [session]=await tx.select({id:sessions.id}).from(sessions).where(and(eq(sessions.id,sessionId),eq(sessions.userId,userId),gt(sessions.expiresAt,new Date()))).for("update");
    if(!session)throw new ApiError(401,"UNAUTHORIZED","Session expirée.");
    const [old]=await tx.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint,input.endpoint)).for("update");
    if(old&&old.userId===userId&&old.sessionId===sessionId&&old.p256dh===input.keys.p256dh&&old.auth===input.keys.auth)return false;
    // Changing the signed-in account/device session also clears old pending deliveries.
    if(old)await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.id,old.id));
    const [inserted]=await tx.insert(pushSubscriptions).values({userId,sessionId,endpoint:input.endpoint,p256dh:input.keys.p256dh,auth:input.keys.auth}).onConflictDoNothing().returning({id:pushSubscriptions.id});
    return inserted?.id ?? null;
  });
  if(activated){
    try{
      // The confirmation is best-effort: do not roll back a valid subscription
      // or send a second message on a repeated subscribe request.
      const [live]=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).innerJoin(sessions,and(eq(sessions.id,pushSubscriptions.sessionId),eq(sessions.userId,pushSubscriptions.userId))).where(and(eq(pushSubscriptions.id,activated),eq(pushSubscriptions.userId,userId),eq(pushSubscriptions.sessionId,sessionId),gt(sessions.expiresAt,new Date()))).limit(1);
      if(live)await sendNotification(input,JSON.stringify(pushActivationMessage()),{TTL:60,timeout:5000,vapidDetails:cfg});
    }catch(error){
      const status=(error as {statusCode?:number}|null)?.statusCode;
      if(status===404||status===410)await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id,activated));
      // Other push-provider failures do not invalidate the saved subscription.
    }
  }
}
export async function removePushSubscription(userId:string,sessionId:string,endpoint:string){
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId,userId),eq(pushSubscriptions.sessionId,sessionId),eq(pushSubscriptions.endpoint,endpoint)));
}
export async function hasPushSubscription(userId:string,sessionId:string,endpoint:string){
  const [row]=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).where(and(eq(pushSubscriptions.userId,userId),eq(pushSubscriptions.sessionId,sessionId),eq(pushSubscriptions.endpoint,endpoint))).limit(1);
  return Boolean(row);
}

let running=false;
export async function dispatchPendingPushNotifications(){
  const cfg=settings();
  if(!cfg||running)return;
  running=true;
  try{
    const now=new Date();
    const candidates=await db.select({n:notifications,s:pushSubscriptions})
      .from(notifications).innerJoin(pushSubscriptions,eq(pushSubscriptions.userId,notifications.userId))
      .innerJoin(sessions,and(eq(sessions.id,pushSubscriptions.sessionId),eq(sessions.userId,pushSubscriptions.userId)))
      .innerJoin(users,eq(users.id,notifications.userId))
      .leftJoin(pushDeliveries,and(eq(pushDeliveries.subscriptionId,pushSubscriptions.id),eq(pushDeliveries.notificationId,notifications.id)))
      .where(and(eq(users.status,"active"),gt(sessions.expiresAt,now),eq(notifications.isRead,false),isNull(notifications.archiveBatchId),inArray(notifications.type,[...PUSH_TYPES]),gte(notifications.createdAt,pushSubscriptions.createdAt),gt(notifications.createdAt,new Date(now.getTime()-24*60*60_000)),or(isNull(pushDeliveries.id),and(inArray(pushDeliveries.state,["sending","retry"]),lt(pushDeliveries.attempts,3),lte(pushDeliveries.nextAttemptAt,now)))))
      .orderBy(notifications.createdAt).limit(20);
    for(const {n,s} of candidates){
      const delivery=await db.transaction(async(tx)=>{
        const [inserted]=await tx.insert(pushDeliveries).values({subscriptionId:s.id,notificationId:n.id,nextAttemptAt:new Date(Date.now()+120_000)}).onConflictDoNothing().returning();
        if(inserted)return inserted;
        const [row]=await tx.select().from(pushDeliveries).where(and(eq(pushDeliveries.subscriptionId,s.id),eq(pushDeliveries.notificationId,n.id))).for("update");
        if(!row||!["sending","retry"].includes(row.state)||row.attempts>=3||row.nextAttemptAt>new Date())return null;
        const [claimed]=await tx.update(pushDeliveries).set({state:"sending",attempts:row.attempts+1,nextAttemptAt:new Date(Date.now()+120_000)}).where(eq(pushDeliveries.id,row.id)).returning();
        return claimed??null;
      });
      if(!delivery)continue;
      let authorized=false;
      try{
        const actor=await getAuthenticatedUser(n.userId);
        if(actor?.status==="active"){
          if(n.type==="school_registration_submitted"||n.type==="school_registration_expiring")authorized=await actorCanReviewSchoolRegistrations(actor);
          else if(n.resourceType==="request"&&n.resourceId){await getRequestById(actor,n.resourceId);authorized=true;}
          else if(n.type==="school_registration_approved")authorized=true;
        }
        const [live]=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).innerJoin(sessions,and(eq(sessions.id,pushSubscriptions.sessionId),eq(sessions.userId,pushSubscriptions.userId))).where(and(eq(pushSubscriptions.id,s.id),eq(pushSubscriptions.userId,n.userId),gt(sessions.expiresAt,new Date()))).limit(1);
        if(!authorized||!live||!isAllowedPushEndpoint(s.endpoint)){await db.update(pushDeliveries).set({state:"skipped"}).where(eq(pushDeliveries.id,delivery.id));continue;}
        await sendNotification({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}},JSON.stringify(pushMessage(n.type,n.resourceId,n.id)),{TTL:300,timeout:10000,vapidDetails:cfg});
        await db.update(pushDeliveries).set({state:"sent",sentAt:new Date()}).where(eq(pushDeliveries.id,delivery.id));
      }catch(error){
        const status=(error as {statusCode?:number}|null)?.statusCode;
        if(status===404||status===410){await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id,s.id));continue;}
        await db.update(pushDeliveries).set({state:delivery.attempts>=3?"failed":"retry",nextAttemptAt:new Date(Date.now()+60_000*delivery.attempts)}).where(eq(pushDeliveries.id,delivery.id));
      }
    }
  }finally{running=false;}
}
