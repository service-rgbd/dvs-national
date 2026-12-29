import {customFetch} from './custom-fetch';
export type OperationalArchiveScope={kind:'activity';activityId:string}|{kind:'operations'};
export type OperationalArchiveCounts={activities:number;requests:number;media:number;files:number;documents:number;reports:number;notifications:number};
export type OperationalArchivePreview={scope:OperationalArchiveScope;counts:OperationalArchiveCounts;title:string;fingerprint:string;confirmation:string;note:string};
export type OperationalArchiveSummary={id:string;kind:string;title:string;reason:string;counts:OperationalArchiveCounts;createdAt:string;restoredAt:string|null};
const base='/api/admin/operational-archives';
function post<T>(path:string,body:unknown){return customFetch<T>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}
export function previewOperationalArchive(scope:OperationalArchiveScope){return post<OperationalArchivePreview>(base+'/preview',scope);}
export function archiveOperations(input:{scope:OperationalArchiveScope;fingerprint:string;confirmation:string;reason:string}){return post<OperationalArchiveSummary>(base,input);}
export function listOperationalArchives(){return customFetch<{data:OperationalArchiveSummary[]}>(base,{method:'GET'});}
export function restoreOperationalArchive(id:string,confirmation:string){return post<{id:string;restoredAt:string}>(base+'/'+encodeURIComponent(id)+'/restore',{confirmation});}
