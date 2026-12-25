import { useQuery } from '@tanstack/react-query';
import { customFetch } from './custom-fetch';
import { listPublicActivities } from './generated/api';
import type { ActivityListResponse, ListPublicActivitiesParams } from './generated/api.schemas';
type PolicyResponse=ActivityListResponse & { publicationPolicy?:string };
export type ExplicitActivityPublicationStatus={published:boolean;eligible:boolean;publishedAt:string|null};
export async function listAuthorizedPublicActivities(params?:ListPublicActivitiesParams,options?:Parameters<typeof customFetch>[1]):Promise<ActivityListResponse>{
  const data:PolicyResponse=await listPublicActivities(params,options);
  if(data.publicationPolicy!=='explicit-v1') throw new Error('La publication explicite des activités n’est pas encore disponible.');
  return data;
}
export function useListAuthorizedPublicActivities(params?:ListPublicActivitiesParams){
  return useQuery({queryKey:['authorized-public-activities',params],queryFn:({signal})=>listAuthorizedPublicActivities(params,{signal}),retry:false,staleTime:0,refetchOnWindowFocus:true});
}
export function getActivityPublication(id:string,options?:Parameters<typeof customFetch>[1]){
  return customFetch<ExplicitActivityPublicationStatus>(`/api/activities/${encodeURIComponent(id)}/publication`,{...options,method:'GET'});
}
export function updateActivityPublication(id:string,published:boolean){
  return customFetch<ExplicitActivityPublicationStatus>(`/api/activities/${encodeURIComponent(id)}/publication`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({published})});
}
