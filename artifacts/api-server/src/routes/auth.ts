import { Router, type IRouter } from "express";
import {
  AuthMeResponse,
  AuthLoginBody,
  AuthLoginResponse,
  RegisterSchoolBody,
  RegisterSchoolResponse,
} from "@workspace/api-zod";

import { unauthorized } from "../lib/errors";
import {
  clearSessionCookie,
  getClientIp,
  isLoginRateLimited,
  loginRateLimitMaxAttempts,
  loginRateLimitWindowMs,
  resetLoginRateLimit,
  setSessionCookie,
} from "../lib/auth-cookies";
import { requireAuth } from "../middleware/auth";
import {
  countRecentFailedLogins,
  createSession,
  deleteSessionByToken,
  findUserByEmail,
  getAuthenticatedUser,
  recordLoginEvent,
  updateLastLogin,
  verifyPasswordOrDummy,
} from "../repositories/auth";
import { registerSchool } from "../repositories/school-registrations";
import { SESSION_COOKIE_NAME } from "../config/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res, next) => {
  try {
    const body = AuthLoginBody.parse(req.body);
    const ipAddress = getClientIp(req);
    const userAgent =
      typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : undefined;
    const rateLimitKey = `${ipAddress ?? "unknown"}:${body.email.trim().toLowerCase()}`;
    const recentFailures = await countRecentFailedLogins({
      email: body.email,
      ipAddress,
      windowMs: loginRateLimitWindowMs(),
    });

    if (recentFailures >= loginRateLimitMaxAttempts() || isLoginRateLimited(rateLimitKey)) {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Trop de tentatives. Réessayez dans quelques minutes.",
        },
      });
      return;
    }

    const user = await findUserByEmail(body.email);

    const invalidCredentials = () => {
      void recordLoginEvent({
        userId: user?.id,
        emailAttempted: body.email,
        success: false,
        ipAddress,
        userAgent,
      });
      throw unauthorized("Identifiants invalides.");
    };

    const passwordValid = await verifyPasswordOrDummy(body.password, user?.passwordHash);
    if (!user || !passwordValid) {
      invalidCredentials();
      return;
    }

    if (user.status === "pending_verification") {
      throw unauthorized(
        "Votre inscription est en cours de vérification par la Direction de la Vie Scolaire.",
      );
    }

    if (user.status !== "active") {
      invalidCredentials();
      return;
    }

    const { token, expiresAt } = await createSession(user.id, { ipAddress, userAgent });
    await updateLastLogin(user.id);
    await recordLoginEvent({
      userId: user.id,
      emailAttempted: body.email,
      success: true,
      ipAddress,
      userAgent,
    });

    resetLoginRateLimit(rateLimitKey);
    setSessionCookie(res, token, expiresAt);

    const authUser = await getAuthenticatedUser(user.id);
    if (!authUser) {
      throw unauthorized("Identifiants invalides.");
    }

    const payload = AuthLoginResponse.parse({ user: authUser });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/auth/register-school", async (req, res, next) => {
  try {
    const body = RegisterSchoolBody.parse(req.body);
    const ipAddress = getClientIp(req);
    const rateLimitKey = `register:${ipAddress ?? "unknown"}:${body.email.trim().toLowerCase()}`;

    if (isLoginRateLimited(rateLimitKey)) {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Trop de tentatives. Réessayez dans quelques minutes.",
        },
      });
      return;
    }

    const result = await registerSchool({
      email: body.email,
      fullName: body.fullName,
      password: body.password,
      establishmentName: body.establishmentName,
      drenaId: body.drenaId,
      cycle: body.cycle,
    });

    resetLoginRateLimit(rateLimitKey);
    const payload = RegisterSchoolResponse.parse({
      matched: result.matched,
      drenaName: result.drenaName,
      establishmentName: result.establishmentName,
      message: `${result.establishmentName} est rattaché à ${result.drenaName} et figure dans l’annuaire. La DVS activera le compte après vérification.`,
    });
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
});

router.post("/auth/logout", async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof token === "string" && token.length > 0) {
      await deleteSessionByToken(token);
    }
    clearSessionCookie(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

router.get("/auth/me", requireAuth, async (req, res, next) => {
  try {
    const authUser = req.authUser;
    if (!authUser) {
      throw unauthorized();
    }

    const payload = AuthMeResponse.parse({ user: authUser });
    res.json(payload);
  } catch (error) {
    next(error);
  }
});

export default router;
