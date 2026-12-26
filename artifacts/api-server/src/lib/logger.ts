import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "res.headers['set-cookie']",
  "password",
  "passwordHash",
  "password_hash",
  "token",
  "tokenHash",
  "secret",
  "authorization",
  "cookie",
  "*.password",
  "*.passwordHash",
  "*.password_hash",
  "*.token",
  "*.tokenHash",
  "*.secret",
  "*.authorization",
  "*.cookie",
  "*.*.password",
  "*.*.passwordHash",
  "*.*.token",
  "err.password",
  "err.config.password",
  "body.password",
  "req.body.password",
  "req.body.verificationCode",
  "body.verificationCode",
  "*.verificationCode",
  "*.digest",
];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: REDACT_PATHS,
    censor: "[Redacted]",
  },
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: { colorize: true },
        },
      }),
});
