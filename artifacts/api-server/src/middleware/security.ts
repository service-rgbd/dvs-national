import type { NextFunction, Request, Response } from "express";

import { isAllowedCorsOrigin } from "../lib/auth-cookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
}

function requestHasSessionCookie(req: Request): boolean {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  if (!cookies) return false;
  return Object.values(cookies).some((value) => typeof value === "string" && value.length > 0);
}

function originFromReferer(referer: unknown): string | undefined {
  if (typeof referer !== "string" || referer.length === 0) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}

/**
 * CSRF : CORS ne suffit pas. Une mutation authentifiée par cookie exige une
 * Origin (ou à défaut un Referer) appartenant aux origines autorisées.
 * Une requête cookie sans Origin ni Referer est refusée.
 */
export function rejectDisallowedMutatingOrigin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = typeof req.headers.origin === "string" ? req.headers.origin : undefined;
  const origin = originHeader ?? originFromReferer(req.headers.referer);
  const cookieAuth = requestHasSessionCookie(req);

  if (!origin) {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Origine requise pour cette opération.",
      },
    });
    return;
  }

  if (!isAllowedCorsOrigin(origin)) {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Origine non autorisée.",
      },
    });
    return;
  }

  next();
}
