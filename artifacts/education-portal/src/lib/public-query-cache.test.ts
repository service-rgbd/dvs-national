import test from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { installPublicQueryCache, readPublicCache, PUBLIC_DRENA_TTL, PUBLIC_STATS_TTL } from './public-query-cache.ts';

function makeStorage(){
  const map=new Map<string,string>();
  return {map,getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value)},removeItem:(key:string)=>{map.delete(key)}};
}
const drenaKey=['/api/drena'];
const drena={data:[{id:'d1',code:'ABJ1',name:'DREN 1',regionId:'r1',regionName:'Abidjan',establishmentsActive:142,internal:'secret'}]};
const statsKey=['/api/statistics/public'];
const stats={establishments:142,establishmentsActive:142,establishmentsWithAdministrativeData:4,updatedAt:new Date().toISOString(),byDrena:[{id:'d1',name:'DREN 1',establishmentsActive:142,schoolRegistrations:2}]};
const geo={id:'g1',name:'Commune'};
const schoolsKey=['/api/establishments',{page:1,pageSize:20,status:'active'}];
const schools={data:[{id:'s1',establishmentCode:'123',name:'École de test',status:'active',region:geo,drena:geo,locality:geo,email:'privacy@example.test',contacts:'PRIVATE_PHONE',portalActivityAuthorized:true,photoUrl:'https://example.test/secret-token'}],pagination:{page:1,pageSize:20,total:1,totalPages:1}};
const aggregate={establishments:1,active:1,activities:1,schoolsWithActivities:1,regions:[{id:'g1',name:'zone',total:1,active:1,activities:1}],drena:[],activityTypes:[{label:'Sport',count:1}],unmatchedActivities:0,readAt:new Date().toISOString()};
const json=(storage:ReturnType<typeof makeStorage>)=>[...storage.map.values()].join('');
const makeClient=()=>new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});

test('reload uses existing freshness window, no second request',async()=>{
  const storage=makeStorage(), a=makeClient(), b=makeClient();
  const unA=installPublicQueryCache(a,'fixture',storage);
  const original=Date.now()-2_000;
  a.setQueryData(drenaKey,drena,{updatedAt:original});
  const unB=installPublicQueryCache(b,'fixture',storage);
  let calls=0;
  const got=await b.fetchQuery({queryKey:drenaKey,queryFn:async()=>{calls++;return drena}});
  assert.equal(calls,0);assert.equal(got.data[0].establishmentsActive,142);
  assert.equal(b.getQueryState(drenaKey)?.dataUpdatedAt,original);
  unA();unB();a.clear();b.clear();
});
test('only allowlisted public projections are persisted; contacts and query text never persist',()=>{
  const storage=makeStorage(), a=makeClient();
  const dispose=installPublicQueryCache(a,'fixture',storage);
  a.setQueryData(schoolsKey,schools); a.setQueryData(drenaKey,drena);a.setQueryData(statsKey,stats);a.setQueryData(['public-observatory-v1'],aggregate);
  a.setQueryData(['/api/establishments',{search:'private-person'}],schools);
  a.setQueryData(['/api/establishments',{page:3,status:'inactive'}],schools);
  a.setQueryData(['/api/auth/me'],{token:'private-session'});
  a.setQueryData(['/api/activities/public'],{data:[{id:'private-activity'}]});
  const raw=json(storage);const entries=readPublicCache(raw);
  assert.equal(entries.length,4);
  for(const forbidden of ['privacy@example.test','PRIVATE_PHONE','portalActivityAuthorized','secret-token','private-person','private-session','private-activity','internal'])assert.equal(raw.includes(forbidden),false,forbidden);
  dispose();a.clear();
});
test('expired, future and malformed records are rejected',async()=>{
  const storage=makeStorage(), a=makeClient();
  const dispose=installPublicQueryCache(a,'fixture',storage);
  a.setQueryData(drenaKey,drena,{updatedAt:Date.now()-PUBLIC_DRENA_TTL-1});
  a.setQueryData(statsKey,stats,{updatedAt:Date.now()+100_000});
  assert.equal(storage.map.size,0);
  assert.deepEqual(readPublicCache('not-json'),[]);
  assert.deepEqual(readPublicCache(JSON.stringify({version:1,entries:[{key:statsKey,data:{},updatedAt:Date.now()}]})),[]);
  const oldStat={version:1,entries:[{key:statsKey,data:stats,updatedAt:Date.now()-PUBLIC_STATS_TTL-1}]};
  storage.setItem('pnigvs:public-query-cache:v1:fixture',JSON.stringify(oldStat));
  const b=makeClient();const unB=installPublicQueryCache(b,'fixture',storage);
  let calls=0;await b.fetchQuery({queryKey:statsKey,queryFn:async()=>{calls++;return stats}});
  assert.equal(calls,1);
  dispose();unB();a.clear();b.clear();
});
test('explicit invalidation, clearing and errors do not keep persisted stale data',async()=>{
  const storage=makeStorage(), a=makeClient();
  const dispose=installPublicQueryCache(a,'fixture',storage);
  a.setQueryData(drenaKey,drena);
  await a.invalidateQueries({queryKey:drenaKey,refetchType:'none'});
  assert.equal(storage.map.size,0);
  a.setQueryData(statsKey,stats);
  await assert.rejects(a.fetchQuery({queryKey:statsKey,staleTime:0,queryFn:async()=>{throw Error('offline')}}));
  assert.equal(storage.map.size,0);
  a.setQueryData(drenaKey,drena);a.clear();assert.equal(storage.map.size,0);
  dispose();
});
test('different API scopes do not share cache, and blocked storage never blocks requests',async()=>{
  const storage=makeStorage(), a=makeClient(),b=makeClient(),c=makeClient();
  const unA=installPublicQueryCache(a,'api-a',storage);a.setQueryData(drenaKey,drena);
  const unB=installPublicQueryCache(b,'api-b',storage);assert.equal(b.getQueryData(drenaKey),undefined);
  const unavailable={getItem:()=>{throw Error('denied')},setItem:()=>{throw Error('quota')},removeItem:()=>{throw Error('denied')}};
  const unC=installPublicQueryCache(c,'blocked',unavailable);
  assert.deepEqual(await c.fetchQuery({queryKey:drenaKey,queryFn:async()=>drena}),drena);
  unA();unB();unC();a.clear();b.clear();c.clear();
});
test('partial observatory, inactive school and oversized payload are not persisted',()=>{
  const storage=makeStorage(),a=makeClient();const dispose=installPublicQueryCache(a,'fixture',storage);
  a.setQueryData(['public-observatory-v1'],{...aggregate,activities:null});
  a.setQueryData(schoolsKey,{...schools,data:[{...schools.data[0],status:'archived'}]});
  assert.equal(storage.map.size,0);
  for(let page=1;page<=20;page++)a.setQueryData(['/api/establishments',{page,pageSize:20}],schools);
  assert.ok(readPublicCache(json(storage)).length<=16);
  dispose();a.clear();
});
