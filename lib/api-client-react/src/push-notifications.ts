import {customFetch} from "./custom-fetch";
export type PushConfiguration={available:boolean;publicKey:string|null};
export const getPushConfig=()=>customFetch<PushConfiguration>("/api/notifications/push/config",{method:"GET"});
const post=<T>(action:string,data:unknown)=>customFetch<T>("/api/notifications/push/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
export const getPushStatus=(endpoint:string)=>post<{active:boolean}>("status",{endpoint});
export const subscribePush=(subscription:PushSubscriptionJSON)=>post<void>("subscribe",subscription);
export const unsubscribePush=(endpoint:string)=>post<void>("unsubscribe",{endpoint});
