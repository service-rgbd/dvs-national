import { deleteCookie, setCookie } from "hono/cookie";
import type { Context } from "hono";

import { isLoginRateLimited, resetLoginRateLimit } from "../lib/auth-cookies";
import { isProduction, sessionCookieName, type AuthVariables, type WorkerEnv } from "./types";

function sessionCookieBase(env: WorkerEnv) {
  const explicit = env.PNIGVS_SESSION_COOKIE_DOMAIN?.trim();
  const domain =
    explicit || (isProduction(env) ? ".voyagesdecouvertes-menaet.ci" : undefined);
  return {
    httpOnly: true,
    secure: true,
    sameSite: "Lax" as const,
    path: "/",
    ...(domain ? { domain } : {}),
  };
}

export { isLoginRateLimited, resetLoginRateLimit };

export function setSessionCookie(
  c: Context<{ Bindings: WorkerEnv; Variables: AuthVariables }>,
  token: string,
  expiresAt: Date,
): void {
  setCookie(c, sessionCookieName(c.env), token, {
    ...sessionCookieBase(c.env),
    secure: isProduction(c.env),
    expires: expiresAt,
  });
}

export function clearSessionCookie(
  c: Context<{ Bindings: WorkerEnv; Variables: AuthVariables }>,
): void {
  deleteCookie(c, sessionCookieName(c.env), {
    ...sessionCookieBase(c.env),
    secure: isProduction(c.env),
  });
}

export function getClientIp(c: Context): string | undefined {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim();
  }
  return c.req.header("cf-connecting-ip") ?? undefined;
}
