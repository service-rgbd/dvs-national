/** Only known browser push services, never arbitrary callback URLs. */
export function isAllowedPushEndpoint(value:string):boolean {
  try{
    const u=new URL(value);
    const h=u.hostname.toLowerCase();
    const known=h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="web.push.apple.com"||h.endsWith(".push.apple.com")||h.endsWith(".notify.windows.com");
    return known&&u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname.length>1&&value.length<=2048;
  }catch{return false;}
}
export const PUSH_TYPES=["school_registration_submitted","school_registration_expiring","school_registration_approved","request_submitted","request_submitted_dvs","request_forwarded","request_status_changed","request_returned_for_correction"] as const;
export function pushMessage(type:string,resourceId:string|null,id:string){
  const registration=type.startsWith("school_registration_");
  const title=type==="school_registration_submitted"?"Nouvelle inscription scolaire":type==="school_registration_expiring"?"Inscription bientôt expirée":type==="school_registration_approved"?"Inscription validée":"Nouvelle alerte de demande";
  const validId=resourceId&&/^[0-9a-f-]{36}$/i.test(resourceId);
  const path=type==="school_registration_approved"?"/app/notifications":registration&&validId?"/app/administration/comptes?inscription="+resourceId:validId?"/app/demandes/"+resourceId:"/app/notifications";
  return {title,body:"Ouvrez PNIGVS pour consulter le dossier.",path,tag:"pnigvs-"+id};
}

/** Confirmation sent only to the newly activated device, never broadcast. */
export function pushActivationMessage(){
  return {title:"Félicitations, vous avez activé les notifications !",body:"Vous recevrez désormais les alertes PNIGVS sur cet appareil.",path:"/app/notifications",tag:"pnigvs-push-activated",kind:"push-activated"};
}
