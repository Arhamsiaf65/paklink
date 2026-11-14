import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { BACKEND_DIR } from "./paths.mjs";
import path from "node:path";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

/** Reads be/.env — the single source of truth for local infrastructure credentials. */
export function loadBackendEnv() {
  const envPath = path.join(BACKEND_DIR, ".env");
  if (!existsSync(envPath)) {
    throw new Error(`Missing ${envPath}. Create it (DATABASE_URL, REDIS_URL, ...) before starting the stack.`);
  }
  return parseEnv(readFileSync(envPath, "utf8"));
}

function requireUrl(env, key) {
  const raw = env[key]?.trim();
  if (!raw) {
    throw new Error(`${key} is not set in be/.env`);
  }
  const url = new URL(raw);
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      `${key} points at "${url.hostname}", not localhost. The local Docker stack only serves localhost URLs.`,
    );
  }
  return url;
}

/**
 * Derives the docker-compose variables from the backend's connection strings so the
 * containers are always created with exactly the credentials the backend will use.
 */
export function deriveInfraEnv(backendEnv) {
  const database = requireUrl(backendEnv, "DATABASE_URL");
  const redis = requireUrl(backendEnv, "REDIS_URL");

  const databaseName = database.pathname.replace(/^\//, "");
  if (!databaseName) {
    throw new Error("DATABASE_URL in be/.env must include a database name");
  }
  if (!redis.password) {
    throw new Error("REDIS_URL in be/.env must include a password (redis://:<password>@localhost:6379)");
  }

  return {
    POSTGRES_USER: decodeURIComponent(database.username),
    POSTGRES_PASSWORD: decodeURIComponent(database.password),
    POSTGRES_DB: databaseName,
    POSTGRES_PORT: database.port || "5432",
    REDIS_PASSWORD: decodeURIComponent(redis.password),
    REDIS_PORT: redis.port || "6379",
    OCR_PORT: ocrPort(backendEnv),
  };
}

function ocrPort(backendEnv) {
  const raw = backendEnv.OCR_SERVICE_URL?.trim();
  return raw ? new URL(raw).port || "8000" : "8000";
}

/** Same server and credentials, different database: test and demo runs never touch dev data. */
export function toIsolatedDatabaseUrl(databaseUrl, suffix) {
  const url = new URL(databaseUrl);
  const devName = url.pathname.replace(/^\//, "");
  url.pathname = `/${devName}_${suffix}`;
  return url.toString();
}

export const toE2eDatabaseUrl = (databaseUrl) => toIsolatedDatabaseUrl(databaseUrl, "e2e");

export const APP_PORTS = Object.freeze({
  backend: Number(process.env.BACKEND_PORT ?? 3000),
  web: Number(process.env.WEB_PORT ?? 3001),
  admin: Number(process.env.ADMIN_PORT ?? 3002),
});
