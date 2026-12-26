import { eq, sql } from "drizzle-orm";
import { db, schoolEmailChallenges } from "@workspace/db";
import { ApiError } from "../lib/errors";
import { CODE_TTL_MS, normalizedEmail, newCode, codeDigest, matchesCode, canTryCode, sendWindow } from "../lib/school-email-policy";

export type SchoolTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function secret():string {
  const value=process.env.PNIGVS_EMAIL_OTP_SECRET;
  if(!value||value.length<32) throw new ApiError(503,"EMAIL_VERIFICATION_UNAVAILABLE","Vérification du courriel indisponible.");
  return value;
}
function transport(){
  const key=process.env.PNIGVS_EMAIL_API_KEY;
  const from=process.env.PNIGVS_EMAIL_FROM;
  if(!key||!from) throw new ApiError(503,"EMAIL_VERIFICATION_UNAVAILABLE","L’envoi de courriels n’est pas encore configuré.");
  return {key,from};
}
const limited=()=>new ApiError(429,"RATE_LIMITED","Trop de demandes. Réessayez plus tard.");
export async function beginSchoolEmailVerification(rawEmail:string) {
  const email=normalizedEmail(rawEmail);
  const config=transport();
  const otpSecret=secret();
  const {code,nonce}=newCode();
  const digest=codeDigest(otpSecret,email,nonce,code);
  const result=await db.transaction(async(tx)=>{
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"school-otp:"+email}))`);
    const now=new Date();
    const [row]=await tx.select().from(schoolEmailChallenges).where(eq(schoolEmailChallenges.email,email)).for("update");
    const window=sendWindow(row,now);
    if(window==="cooldown")throw new ApiError(429,"RESEND_COOLDOWN","Patientez 60 secondes avant de renvoyer un code.");
    if(window==="limited")throw limited();
    const reset=window==="new";
    const data={email,digest,nonce,expiresAt:new Date(now.getTime()+CODE_TTL_MS),lastSentAt:now,windowStartedAt:reset?now:row!.windowStartedAt,sendCount:reset?1:row!.sendCount+1,attempts:reset?0:row!.attempts,consumedAt:null};
    await tx.insert(schoolEmailChallenges).values(data).onConflictDoUpdate({target:schoolEmailChallenges.email,set:data});
    return data;
  });
  try {
    const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+config.key,"Content-Type":"application/json"},body:JSON.stringify({from:config.from,to:[email],subject:"PNIGVS — Votre code de vérification",text:"Votre code PNIGVS : "+code+"\nValable 10 minutes. Ne le communiquez à personne. Si vous n’êtes pas à l’origine de cette inscription, ignorez ce message."}),signal:AbortSignal.timeout(10000)});
    if(!r.ok) throw new Error("mail transport failed");
  } catch {
    await db.update(schoolEmailChallenges).set({expiresAt:new Date()}).where(eq(schoolEmailChallenges.digest,digest));
    throw new ApiError(503,"EMAIL_DELIVERY_FAILED","Impossible d’envoyer le code. Réessayez dans un instant.");
  }
  return {expiresInSeconds:Math.floor((result.expiresAt.getTime()-result.lastSentAt.getTime())/1000),resendAfterSeconds:60};
}

/** Called inside the registration transaction. Return false (not throw) so failed attempts commit. */
export async function verifySchoolEmailCode(tx:SchoolTx,rawEmail:string,code:string):Promise<boolean> {
  const email=normalizedEmail(rawEmail);
  const otpSecret=secret();
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"school-otp:"+email}))`);
  const [row]=await tx.select().from(schoolEmailChallenges).where(eq(schoolEmailChallenges.email,email)).for("update");
  const now=new Date();
  if(!row||!canTryCode(row,now)) return false;
  const ok=matchesCode(row.digest,codeDigest(otpSecret,email,row.nonce,code));
  await tx.update(schoolEmailChallenges).set(ok?{consumedAt:now}:{attempts:row.attempts+1}).where(eq(schoolEmailChallenges.email,email));
  return ok;
}
