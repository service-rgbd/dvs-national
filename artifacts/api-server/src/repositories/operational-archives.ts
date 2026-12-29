import { createHash } from "node:crypto";
import { and, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  activities, db, documents, mediaPublicationFiles, mediaPublications,
  notifications, operationalArchiveBatches, reports, requests,
} from "@workspace/db";
import { assertDvsAccountAuthority } from "./dvs-account-access";
import { writeAuditLog } from "../lib/audit";
import { badRequest, conflict, notFound } from "../lib/errors";
import type { AuthenticatedUser } from "./auth";
import type { SchoolTx } from "./school-email-challenges";

type Connection = typeof db | SchoolTx;
export type ArchiveScope = { kind: "activity"; activityId: string } | { kind: "operations" };
type Row = { id: string; updatedAt?: Date | null; createdAt?: Date | null };
const archiveLimit = 5000;
const countsZero = (counts: Record<string, number>) => Object.values(counts).every(n => n === 0);
const sorted = (rows: Row[]) => rows.map(row => [row.id, row.updatedAt?.toISOString() ?? row.createdAt?.toISOString() ?? ""]).sort((a,b)=>a[0]!.localeCompare(b[0]!));
const ids = (rows: Row[]) => rows.map(row => row.id);
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

async function collect(connection: Connection, scope: ArchiveScope) {
  const activityRows = await connection.select({id:activities.id,updatedAt:activities.updatedAt,title:activities.title})
    .from(activities).where(and(isNull(activities.archiveBatchId),scope.kind==="activity"?eq(activities.id,scope.activityId):undefined)).limit(archiveLimit+1);
  if(scope.kind==="activity" && !activityRows.length) throw notFound("Sortie introuvable ou déjà archivée.");
  if(activityRows.length>archiveLimit)throw badRequest("Plus de 5 000 sorties : archivez par lots plus petits.");
  const activityIds=ids(activityRows);
  const requestRows=await connection.select({id:requests.id,updatedAt:requests.updatedAt}).from(requests)
    .where(and(isNull(requests.archiveBatchId),scope.kind==="activity"?inArray(requests.activityId,activityIds):undefined)).limit(archiveLimit+1);
  const mediaRows=await connection.select({id:mediaPublications.id,updatedAt:mediaPublications.updatedAt}).from(mediaPublications)
    .where(and(isNull(mediaPublications.archiveBatchId),scope.kind==="activity"?inArray(mediaPublications.activityId,activityIds):undefined)).limit(archiveLimit+1);
  // Existing historical reports have no activity_id; never infer links from titles.
  const documentRows=scope.kind==="operations"?await connection.select({id:documents.id,updatedAt:documents.updatedAt}).from(documents)
    .where(and(eq(documents.category,"rapport"),isNull(documents.archivedAt),isNull(documents.archiveBatchId))).limit(archiveLimit+1):[];
  const reportRows=scope.kind==="operations"?await connection.select({id:reports.id,createdAt:reports.createdAt}).from(reports)
    .where(isNull(reports.archiveBatchId)).limit(archiveLimit+1):[];
  if([requestRows,mediaRows,documentRows,reportRows].some(rows=>rows.length>archiveLimit))throw badRequest("Périmètre trop volumineux. Archivez par lots plus petits.");
  const requestIds=ids(requestRows);
  const mediaIds=ids(mediaRows);
  const notificationRows=await connection.select({id:notifications.id,createdAt:notifications.createdAt}).from(notifications)
    .where(and(isNull(notifications.archiveBatchId),or(
      and(eq(notifications.resourceType,"activity"),inArray(notifications.resourceId,activityIds)),
      and(eq(notifications.resourceType,"request"),inArray(notifications.resourceId,requestIds)),
      and(inArray(notifications.resourceType,["media","media_publication"]),inArray(notifications.resourceId,mediaIds)),
      and(eq(notifications.resourceType,"document"),inArray(notifications.resourceId,ids(documentRows))),
      and(eq(notifications.resourceType,"report"),inArray(notifications.resourceId,ids(reportRows)))
    ))).limit(archiveLimit+1);
  const mediaFiles=mediaIds.length ? await connection.select({total:count()}).from(mediaPublicationFiles).where(inArray(mediaPublicationFiles.publicationId,mediaIds)) : [{total:0}];
  const groups={activities:activityRows,requests:requestRows,media:mediaRows,documents:documentRows,reports:reportRows,notifications:notificationRows};
  if(Object.values(groups).some(rows=>rows.length>archiveLimit))throw badRequest("Périmètre trop volumineux. Archivez par lots plus petits.");
  const counts={activities:activityRows.length,requests:requestRows.length,media:mediaRows.length,files:Number(mediaFiles[0]?.total??0),documents:documentRows.length,reports:reportRows.length,notifications:notificationRows.length};
  const title=scope.kind==="activity"?activityRows[0]!.title:"Remise à zéro des sorties et dossiers";
  return {groups,counts,title,fingerprint:digest([scope,Object.entries(groups).map(([k,rows])=>[k,sorted(rows)]),counts.files])};
}

export async function previewOperationalArchive(actor:AuthenticatedUser,scope:ArchiveScope) {
  await assertDvsAccountAuthority(db,actor.id,"director");
  const {counts,title,fingerprint}=await collect(db,scope);
  return {scope,counts,title,fingerprint,
    confirmation:scope.kind==="activity"?"ARCHIVER":"REMETTRE A ZERO",
    note:scope.kind==="activity"?"Les rapports existants ne sont pas reliés à une sortie par un identifiant ; ils ne seront pas archivés automatiquement.":"Comptes, établissements, référentiels, inscriptions et circulaires sont conservés."};
}

export async function archiveOperations(actor:AuthenticatedUser,input:{scope:ArchiveScope;fingerprint:string;confirmation:string;reason:string}) {
  if(input.confirmation!==(input.scope.kind==="activity"?"ARCHIVER":"REMETTRE A ZERO"))throw badRequest("La confirmation exacte est requise.");
  if(input.reason.trim().length<5)throw badRequest("Indiquez le motif administratif.");
  return db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,"director",true);
    // Short serializing lock: preview must match the current data at archival time.
    await tx.execute(sql`LOCK TABLE activities, requests, media_publications, media_publication_files, documents, reports, notifications IN SHARE ROW EXCLUSIVE MODE`);
    const {groups,counts,title,fingerprint}=await collect(tx,input.scope);
    if(fingerprint!==input.fingerprint)throw conflict("Les données ont changé. Rechargez le récapitulatif avant de confirmer.");
    if(countsZero(counts))throw badRequest("Aucun élément à archiver.");
    const [batch]=await tx.insert(operationalArchiveBatches).values({kind:input.scope.kind,title,reason:input.reason.trim(),counts,createdBy:actor.id}).returning();
    if(!batch)throw badRequest("Impossible de créer le lot d'archives.");
    const archiveBatchId=batch.id;
    if(groups.activities.length)await tx.update(activities).set({archiveBatchId}).where(inArray(activities.id,ids(groups.activities)));
    if(groups.requests.length)await tx.update(requests).set({archiveBatchId}).where(inArray(requests.id,ids(groups.requests)));
    if(groups.media.length)await tx.update(mediaPublications).set({archiveBatchId}).where(inArray(mediaPublications.id,ids(groups.media)));
    if(groups.documents.length)await tx.update(documents).set({archiveBatchId,archivedAt:batch.createdAt}).where(inArray(documents.id,ids(groups.documents)));
    if(groups.reports.length)await tx.update(reports).set({archiveBatchId}).where(inArray(reports.id,ids(groups.reports)));
    if(groups.notifications.length)await tx.update(notifications).set({archiveBatchId}).where(inArray(notifications.id,ids(groups.notifications)));
    await writeAuditLog({userId:actor.id,action:"operation.archive",entityType:"operational_archive",entityId:batch.id,newValues:{title,reason:input.reason.trim(),counts}},tx);
    return {id:batch.id,kind:batch.kind,title,reason:batch.reason,counts,createdAt:batch.createdAt,restoredAt:null};
  });
}

export async function listOperationalArchives(actor:AuthenticatedUser) {
  await assertDvsAccountAuthority(db,actor.id,"director");
  const rows=await db.select().from(operationalArchiveBatches).orderBy(desc(operationalArchiveBatches.createdAt)).limit(100);
  return rows.map(row=>({id:row.id,kind:row.kind,title:row.title,reason:row.reason,counts:row.counts,createdAt:row.createdAt,restoredAt:row.restoredAt}));
}

export async function restoreOperationalArchive(actor:AuthenticatedUser,id:string,confirmation:string) {
  if(confirmation!=="RESTAURER")throw badRequest("La confirmation exacte est requise.");
  return db.transaction(async tx=>{
    await assertDvsAccountAuthority(tx,actor.id,"director",true);
    await tx.execute(sql`LOCK TABLE activities, requests, media_publications, media_publication_files, documents, reports, notifications IN SHARE ROW EXCLUSIVE MODE`);
    const [batch]=await tx.select().from(operationalArchiveBatches).where(eq(operationalArchiveBatches.id,id)).for("update").limit(1);
    if(!batch)throw notFound("Archive introuvable.");
    if(batch.restoredAt)throw conflict("Cette archive a déjà été restaurée.");
    await tx.update(activities).set({archiveBatchId:null}).where(eq(activities.archiveBatchId,id));
    await tx.update(requests).set({archiveBatchId:null}).where(eq(requests.archiveBatchId,id));
    await tx.update(mediaPublications).set({archiveBatchId:null}).where(eq(mediaPublications.archiveBatchId,id));
    await tx.update(documents).set({archiveBatchId:null,archivedAt:null}).where(eq(documents.archiveBatchId,id));
    await tx.update(reports).set({archiveBatchId:null}).where(eq(reports.archiveBatchId,id));
    // Restore the original notifications but do not emit duplicate notifications here.
    await tx.update(notifications).set({archiveBatchId:null}).where(eq(notifications.archiveBatchId,id));
    const restoredAt=new Date();
    await tx.update(operationalArchiveBatches).set({restoredAt,restoredBy:actor.id}).where(eq(operationalArchiveBatches.id,id));
    await writeAuditLog({userId:actor.id,action:"operation.restore",entityType:"operational_archive",entityId:id,newValues:{restoredAt:restoredAt.toISOString(),counts:batch.counts}},tx);
    return {id,restoredAt};
  });
}
