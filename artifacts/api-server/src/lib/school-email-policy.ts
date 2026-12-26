import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const RESEND_MS = 60 * 1000;
export const LIMIT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const MAX_SENDS = 5;
export const REGISTRATION_TTL_MS = 48 * 60 * 60 * 1000;

export function normalizedEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function newCode(): { code: string; nonce: string } {
  return {code: randomInt(0, 1_000_000).toString().padStart(6,"0"), nonce: randomBytes(24).toString("hex")};
}

export function codeDigest(secret: string, email: string, nonce: string, code: string): string {
  return createHmac("sha256",secret).update(JSON.stringify([normalizedEmail(email),nonce,code])).digest("hex");
}

export function matchesCode(expected: string, actual: string): boolean {
  if(!/^[0-9a-f]{64}$/.test(expected)||!/^[0-9a-f]{64}$/.test(actual)) return false;
  return timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(actual,"hex"));
}

export function effectiveRegistrationStatus(row:{status:string;emailVerifiedAt:Date|null;expiresAt:Date|null},now:Date):string {
  if(row.status!=="pending") return row.status;
  if(!row.emailVerifiedAt||!row.expiresAt) return "email_unverified";
  return row.expiresAt.getTime()<=now.getTime()?"expired":"pending";
}

export function canTryCode(row:{consumedAt:Date|null;expiresAt:Date;attempts:number}|null|undefined,now:Date):boolean {
  return Boolean(row&&!row.consumedAt&&row.expiresAt>now&&row.attempts<MAX_ATTEMPTS);
}
export function sendWindow(row:{lastSentAt:Date;windowStartedAt:Date;sendCount:number;attempts:number}|null|undefined,now:Date):"new"|"resend"|"cooldown"|"limited" {
  if(!row)return "new";
  if(now.getTime()-row.lastSentAt.getTime()<RESEND_MS)return "cooldown";
  if(now.getTime()-row.windowStartedAt.getTime()>=LIMIT_WINDOW_MS)return "new";
  if(row.sendCount>=MAX_SENDS||row.attempts>=MAX_ATTEMPTS)return "limited";
  return "resend";
}
