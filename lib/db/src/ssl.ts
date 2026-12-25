import type { ConnectionOptions } from "node:tls";

export type DatabaseSslMode = "disable" | "require" | "verify-full";

export type ResolvedDatabaseConnection = {
  connectionString: string;
  ssl: false | ConnectionOptions;
  host: string;
  local: boolean;
  sslMode: DatabaseSslMode;
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const INSECURE_SSLMODES = new Set(["disable", "allow", "prefer", "no-verify"]);

function parseDatabaseUrl(databaseUrl: string): URL {
  try {
    return new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL illisible.");
  }
}

export function isLocalDatabaseHost(host: string): boolean {
  return LOCAL_HOSTS.has(host.trim().toLowerCase());
}

function readSslModeParam(url: URL): string | undefined {
  const value = url.searchParams.get("sslmode") ?? url.searchParams.get("ssl");
  return value?.trim().toLowerCase() || undefined;
}

function stripSslParams(url: URL): string {
  const clone = new URL(url.toString());
  for (const key of ["sslmode", "ssl", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) {
    clone.searchParams.delete(key);
  }
  return clone.toString();
}

function productionLike(env: NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV === "production";
}

/**
 * Décide TLS PostgreSQL.
 * - Bases locales de test : SSL désactivé, sauf demande explicite.
 * - Hôtes distants / production : TLS avec validation de certificat et du nom d'hôte.
 * - refuse sslmode=no-verify, rejectUnauthorized=false, et toute désactivation en production distante.
 */
export function resolveDatabaseConnection(
  databaseUrl: string,
  env: NodeJS.ProcessEnv = process.env,
): ResolvedDatabaseConnection {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL must be set. Did you forget to provision a database?");
  }

  const url = parseDatabaseUrl(databaseUrl);
  const host = url.hostname;
  const local = isLocalDatabaseHost(host);
  const requested = readSslModeParam(url);
  const envMode = env.PGSSLMODE?.trim().toLowerCase();
  const explicitInsecure =
    requested === "no-verify" ||
    envMode === "no-verify" ||
    env.PNIGVS_DB_SSL_REJECT_UNAUTHORIZED === "false";

  if (explicitInsecure) {
    throw new Error(
      "Configuration PostgreSQL refusée : la validation TLS ne peut pas être désactivée.",
    );
  }

  if (!local && (requested === "disable" || envMode === "disable")) {
    throw new Error(
      "Configuration PostgreSQL refusée : un hôte distant exige TLS avec vérification du certificat.",
    );
  }

  if (productionLike(env) && !local && requested && INSECURE_SSLMODES.has(requested)) {
    throw new Error(
      "Configuration PostgreSQL de production refusée : sslmode non sécurisé.",
    );
  }

  if (local && requested !== "require" && requested !== "verify-full" && requested !== "verify-ca") {
    return {
      connectionString: stripSslParams(url),
      ssl: false,
      host,
      local: true,
      sslMode: "disable",
    };
  }

  const ssl: ConnectionOptions = {
    rejectUnauthorized: true,
  };
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && host !== "::1" && host !== "[::1]") {
    ssl.servername = host;
  }

  return {
    connectionString: stripSslParams(url),
    ssl,
    host,
    local,
    sslMode: "verify-full",
  };
}
