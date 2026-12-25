import type { Response } from "express";

import {
  CORS_ORIGIN,
  IS_PRODUCTION,
  LOGIN_RATE_LIMIT_MAX_ATTEMPTS,
  LOGIN_RATE_LIMIT_WINDOW_MS,
  sessionCookieDomain,
  SESSION_COOKIE_NAME,
} from "../config/auth";

type AttemptWindow = {
  count: number;
  resetAt: number;
};

const loginAttempts = new Map<string, AttemptWindow>();

export function resetLoginRateLimit(key: string): void {
  loginAttempts.delete(key);
}

/** Compteur mémoire de secours (inscription) ; le login s'appuie sur login_events. */
export function isLoginRateLimited(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, {
      count: 1,
      resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  entry.count += 1;
  return entry.count > LOGIN_RATE_LIMIT_MAX_ATTEMPTS;
}

export function loginRateLimitWindowMs(): number {
  return LOGIN_RATE_LIMIT_WINDOW_MS;
}

export function loginRateLimitMaxAttempts(): number {
  return LOGIN_RATE_LIMIT_MAX_ATTEMPTS;
}

function sessionCookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: "lax" as const,
    path: "/",
    ...(sessionCookieDomain() ? { domain: sessionCookieDomain() } : {}),
    ...(expires ? { expires } : {}),
  };
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions());
}

export function getClientIp(req: { ip?: string; headers: Record<string, unknown> }): string | undefined {
  return req.ip;
}

function configuredCorsOrigins(): string[] {
  return CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isPrivateLanOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
    if (/^10(?:\.\d{1,3}){3}$/.test(host)) return true;
    if (/^192\.168(?:\.\d{1,3}){2}$/.test(host)) return true;
    return /^172\.(1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2}$/.test(host);
  } catch {
    return false;
  }
}

export function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true;
  if (configuredCorsOrigins().includes(origin)) return true;
  if (IS_PRODUCTION) return false;
  return isPrivateLanOrigin(origin);
}

export function getCorsOrigin(): string | string[] {
  const origins = configuredCorsOrigins();
  return origins.length > 1 ? origins : origins[0] ?? CORS_ORIGIN;
}
