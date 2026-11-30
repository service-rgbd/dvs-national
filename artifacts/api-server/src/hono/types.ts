import type { AuthenticatedUser } from "../repositories/auth";

export type WorkerEnv = {
  DATABASE_URL: string;
  CORS_ORIGIN?: string;
  NODE_ENV?: string;
  PNIGVS_SESSION_COOKIE?: string;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  R2_PUBLIC_BASE_URL?: string;
  PNIGVS_SESSION_COOKIE_DOMAIN?: string;
};

export type AuthVariables = {
  authUser?: AuthenticatedUser;
  sessionId?: string;
};

export function isProduction(env: WorkerEnv): boolean {
  return env.NODE_ENV === "production";
}

export function sessionCookieName(env: WorkerEnv): string {
  return env.PNIGVS_SESSION_COOKIE ?? "pnigvs_session";
}
