import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { z } from 'zod';

export const PUBLIC_DRENA_TTL = 300_000;
export const PUBLIC_DIRECTORY_TTL = 60_000;
export const PUBLIC_STATS_TTL = 60_000;
const VERSION = 1;
const MAX_ENTRIES = 16;
const MAX_BYTES = 220_000;
const PREFIX = 'pnigvs:public-query-cache:v1:';

const count = z.number().int().nonnegative();
const shortText = z.string().max(500);
const geo = z.object({id: shortText, name: shortText, code: shortText.optional()});
const locality = z.object({id: shortText, name: shortText});
const drenaPayload = z.object({data: z.array(z.object({
  id:shortText, code:shortText, name:shortText, regionId:shortText, regionName:shortText, establishmentsActive:count,
})).max(500)});
// Persist only the public card fields. Email, telephone, permission flags, file
// URLs and all unknown fields are stripped. Details always use their own API.
const directoryPayload = z.object({
  data:z.array(z.object({
    id:shortText, establishmentCode:shortText, name:shortText, status:z.literal('active'),
    teachingOrder:shortText.nullable().optional(), authorizedCycle:shortText.nullable().optional(), recognizedCycle:shortText.nullable().optional(),
    listNumber:count.nullable().optional(), region:geo, drena:geo,
    ddena:geo.nullable().optional(), department:geo.nullable().optional(), locality,
  })).max(100),
  pagination:z.object({page:count, pageSize:count, total:count, totalPages:count}),
});
const nationalPayload = z.object({
  establishments:count, establishmentsActive:count, establishmentsWithAdministrativeData:count,
  updatedAt:shortText, byDrena:z.array(z.object({id:shortText,name:shortText,establishmentsActive:count,schoolRegistrations:count})).max(500),
});
const territory=z.object({id:shortText,name:shortText,total:count,active:count,activities:count});
const observatoryPayload=z.object({
  establishments:count,active:count,activities:count,schoolsWithActivities:count,
  regions:z.array(territory).max(500),drena:z.array(territory).max(500),
  activityTypes:z.array(z.object({label:shortText,count})).max(100),unmatchedActivities:count,readAt:shortText,
});
type Policy={ttl:number; schema:z.ZodTypeAny; key:QueryKey};

/** Never persist arbitrary search text or user-selected free-form filters. */
function directoryKey(key:QueryKey): QueryKey | null {
  if(key.length===1)return ['/api/establishments'];
  const input=key[1];
  if(key.length!==2||!input||typeof input!=='object'||Array.isArray(input))return null;
  const params:Record<string,unknown>={};
  for(const [name,value] of Object.entries(input as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b))){
    if(value===undefined)continue;
    if(name==='page'||name==='pageSize'){
      if(typeof value!=='number'||!Number.isSafeInteger(value)||value<1||value>100)return null;
    }else if(name==='sort'){
      if(typeof value!=='string'||!['name','establishmentCode','listNumber','createdAt','updatedAt'].includes(value))return null;
    }else if(name==='order'){
      if(value!=='asc'&&value!=='desc')return null;
    }else if(name==='status'){
      if(value!=='active')return null;
    }else{return null;}
    params[name]=value;
  }
  return ['/api/establishments',params];
}

function policyFor(key:QueryKey): Policy|null {
  if(!Array.isArray(key))return null;
  if(key[0]==='/api/establishments'){
    const safeKey=directoryKey(key);
    return safeKey?{key:safeKey,ttl:PUBLIC_DIRECTORY_TTL,schema:directoryPayload}:null;
  }
  if(key.length!==1)return null;
  if(key[0]==='/api/drena')return {key,ttl:PUBLIC_DRENA_TTL,schema:drenaPayload};
  if(key[0]==='/api/statistics/public')return {key,ttl:PUBLIC_STATS_TTL,schema:nationalPayload};
  if(key[0]==='public-observatory-v1')return {key,ttl:PUBLIC_STATS_TTL,schema:observatoryPayload};
  return null;
}

type Entry={key:QueryKey; data:unknown; updatedAt:number};
type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
function safeEntry(entry:unknown,now:number):Entry|null {
  if(!entry||typeof entry!=='object')return null;
  const {key,data,updatedAt}=entry as Partial<Entry>;
  if(!key||typeof updatedAt!=='number'||!Number.isSafeInteger(updatedAt)||updatedAt<=0||updatedAt>now)return null;
  const policy=policyFor(key);
  if(!policy||now-updatedAt>=policy.ttl)return null;
  const parsed=policy.schema.safeParse(data);
  if(!parsed.success)return null;
  return {key:policy.key,data:parsed.data,updatedAt};
}

/** Pure helpers also used by the regression tests. */
export function readPublicCache(raw:string|null,now=Date.now()):Entry[]{
  if(!raw||raw.length*2>MAX_BYTES)return [];
  try{
    const value=JSON.parse(raw);
    if(value.version!==VERSION||!Array.isArray(value.entries))return [];
    return value.entries.slice(0,MAX_ENTRIES).map((entry:unknown)=>safeEntry(entry,now)).filter((entry:Entry|null):entry is Entry=>entry!==null);
  }catch{return [];}
}

export function installPublicQueryCache(client:QueryClient,scope:string,storage?:StorageLike){
  // Same query keys and existing client, no second network cache and no auth persistence.
  const defaults=(key:QueryKey,ttl:number)=>client.setQueryDefaults(key,{staleTime:ttl,refetchInterval:ttl,refetchIntervalInBackground:false,refetchOnWindowFocus:true});
  defaults(['/api/drena'],PUBLIC_DRENA_TTL);
  defaults(['/api/establishments'],PUBLIC_DIRECTORY_TTL);
  defaults(['/api/statistics/public'],PUBLIC_STATS_TTL);
  defaults(['public-observatory-v1'],PUBLIC_STATS_TTL);
  let store=storage;
  if(!store){try{store=window.sessionStorage;}catch{return ()=>{};}}
  const storageKey=PREFIX+scope;
  const entries=new Map<string,Entry>();
  try{
    for(const entry of readPublicCache(store.getItem(storageKey))){
      entries.set(JSON.stringify(entry.key),entry);
      client.setQueryData(entry.key,entry.data,{updatedAt:entry.updatedAt});
    }
  }catch{/* storage disabled or corrupt: the live API remains authoritative */}
  function flush(){
    try{
      const now=Date.now();
      const valid=[...entries.values()].map(e=>safeEntry(e,now)).filter((e):e is Entry=>e!==null).sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,MAX_ENTRIES);
      entries.clear(); for(const e of valid)entries.set(JSON.stringify(e.key),e);
      while(valid.length&&JSON.stringify({version:VERSION,entries:valid}).length*2>MAX_BYTES){
        const evicted=valid.pop()!; entries.delete(JSON.stringify(evicted.key));
      }
      if(!valid.length)store?.removeItem(storageKey);
      else store?.setItem(storageKey,JSON.stringify({version:VERSION,entries:valid}));
    }catch{/* quota and restricted storage never block the user */}
  }
  flush();
  return client.getQueryCache().subscribe(event=>{
    const policy=policyFor(event.query.queryKey);
    if(!policy)return;
    const id=JSON.stringify(policy.key);
    if(event.type==='removed'||(event.type==='updated'&&(event.action.type==='invalidate'||event.action.type==='error'))){
      entries.delete(id); flush(); return;
    }
    if(event.type!=='updated'||event.action.type!=='success'||event.query.state.isInvalidated)return;
    const state=event.query.state;
    const next=safeEntry({key:policy.key,data:state.data,updatedAt:state.dataUpdatedAt},Date.now());
    if(next)entries.set(id,next);
    else entries.delete(id);
    flush();
  });
}
