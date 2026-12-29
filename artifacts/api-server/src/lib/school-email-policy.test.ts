import assert from "node:assert/strict";
import {describe,it} from "node:test";
import {CODE_TTL_MS,MAX_ATTEMPTS,REGISTRATION_TTL_MS,RESEND_MS,LIMIT_WINDOW_MS,normalizedEmail,newCode,codeDigest,matchesCode,canTryCode,sendWindow,effectiveRegistrationStatus} from "./school-email-policy";
import {isAllowedPushEndpoint,pushMessage,PUSH_TYPES,pushActivationMessage} from "./push-policy";

describe("Inscription PNIGVS",()=>{
 const now=new Date("2026-12-25T12:00:00Z");
 const secret="test-secret-not-production-0123456789";
 it("normalise le courriel, code six chiffres et nonce distinct",()=>{
   assert.equal(normalizedEmail("  ECOLE@example.test "), "ecole@example.test");
   const a=newCode(),b=newCode();assert.match(a.code,/^\d{6}$/);assert.notEqual(a.nonce,b.nonce);
 });
 it("le code est lié à adresse et nonce, jamais stocké en clair",()=>{
   const a=codeDigest(secret,"ecole@example.test","nonce","123456");
   assert.equal(a.length,64);assert.ok(matchesCode(a,codeDigest(secret,"ECOLE@example.test","nonce","123456")));
   assert.ok(!matchesCode(a,codeDigest(secret,"autre@example.test","nonce","123456")));
   assert.ok(!matchesCode(a,codeDigest(secret,"ecole@example.test","new","123456")));
   assert.ok(!matchesCode(a,codeDigest(secret,"ecole@example.test","nonce","654321")));
 });
 it("code expiré à dix minutes et code consommé refusés",()=>{
   const expiresAt=new Date(now.getTime()+CODE_TTL_MS);
   assert.ok(canTryCode({expiresAt,attempts:0,consumedAt:null},now));
   assert.ok(!canTryCode({expiresAt,attempts:0,consumedAt:null},expiresAt));
   assert.ok(!canTryCode({expiresAt,attempts:0,consumedAt:now},now));
 });
 it("cinquième erreur bloque les tentatives, même après renvoi",()=>{
   const expiresAt=new Date(now.getTime()+CODE_TTL_MS);
   assert.ok(!canTryCode({expiresAt,attempts:MAX_ATTEMPTS,consumedAt:null},now));
   const row={lastSentAt:new Date(now.getTime()-RESEND_MS),windowStartedAt:now,sendCount:1,attempts:MAX_ATTEMPTS};
   assert.equal(sendWindow(row,now),"limited");
 });
 it("renvoi après 60 secondes, quota de cinq par fenêtre",()=>{
   const row={lastSentAt:now,windowStartedAt:now,sendCount:1,attempts:0};
   assert.equal(sendWindow(row,new Date(now.getTime()+RESEND_MS-1)),"cooldown");
   assert.equal(sendWindow(row,new Date(now.getTime()+RESEND_MS)),"resend");
   assert.equal(sendWindow({...row,sendCount:5},new Date(now.getTime()+RESEND_MS)),"limited");
   assert.equal(sendWindow({...row,sendCount:5},new Date(now.getTime()+LIMIT_WINDOW_MS)),"new");
 });
 it("demandes anciennes non confirmées ne sont pas approuvables; 48h exactes",()=>{
   assert.equal(effectiveRegistrationStatus({status:"pending",emailVerifiedAt:null,expiresAt:null},now),"email_unverified");
   const row={status:"pending",emailVerifiedAt:now,expiresAt:new Date(now.getTime()+REGISTRATION_TTL_MS)};
   assert.equal(effectiveRegistrationStatus(row,new Date(row.expiresAt.getTime()-1)),"pending");
   assert.equal(effectiveRegistrationStatus(row,row.expiresAt),"expired");
   assert.equal(effectiveRegistrationStatus({...row,status:"active"},row.expiresAt),"active");
   assert.equal(effectiveRegistrationStatus({...row,status:"expired"},now),"expired");
 });
});
describe("Web Push PNIGVS",()=>{
 it("confirmation d’activation générique, ciblée sur le nouvel appareil",()=>{
   const message=pushActivationMessage();
   assert.equal(message.title,"Félicitations, vous avez activé les notifications !");
   assert.equal(message.path,"/app/notifications");
   assert.equal(message.tag,"pnigvs-push-activated");
   assert.equal(message.kind,"push-activated");
 });
 it("refuse localhost, HTTP, adresses privées et domaines ressemblants",()=>{
   for(const endpoint of ["http://fcm.googleapis.com/send/abc","https://127.0.0.1/test","https://169.254.169.254/latest","https://fcm.googleapis.com.evil.test/foo","https://evilpush.apple.com/foo","https://evil.test/foo","https://user:secret@fcm.googleapis.com/foo","https://fcm.googleapis.com:8443/foo"])assert.equal(isAllowedPushEndpoint(endpoint),false,endpoint);
   for(const endpoint of ["https://fcm.googleapis.com/fcm/send/abc","https://updates.push.services.mozilla.com/wpush/v2/abc","https://web.push.apple.com/abc"])assert.equal(isAllowedPushEndpoint(endpoint),true,endpoint);
 });
 it("messages génériques, lien interne et tag stable",()=>{
   const id="aef68b72-9ddc-4580-9fa9-cc9f0122c42a";
   assert.equal(pushMessage("school_registration_submitted",id,id).path,"/app/administration/comptes?inscription="+id);
   assert.equal(pushMessage("request_submitted",id,id).path,"/app/demandes/"+id);
   assert.equal(pushMessage("request_submitted","https://evil.test",id).path,"/app/notifications");
   assert.equal(pushMessage("school_registration_approved",id,id).path,"/app/notifications");
   assert.equal(pushMessage("request_forwarded",id,id).tag,"pnigvs-"+id);
   assert.ok(PUSH_TYPES.includes("request_submitted_dvs"));
 });
});
