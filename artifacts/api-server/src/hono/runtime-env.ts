import type { WorkerEnv } from "./types";

const RUNTIME_ENV_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_BASE_URL",
  "PNIGVS_SESSION_COOKIE_DOMAIN",
] as const;

/** Expose Worker secrets to code that lit `process.env` (ex. stockage R2). */
export function applyWorkerRuntimeEnv(env: WorkerEnv): void {
  for (const key of RUNTIME_ENV_KEYS) {
    const value = env[key]?.trim();
    if (value) {
      process.env[key] = value;
    }
  }
}
