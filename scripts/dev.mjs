#!/usr/bin/env node
/**
 * One command to run all of ParkLink locally:
 *   Docker (postgres, redis[, ocr]) -> Prisma schema sync -> admin seed -> backend + web + admin.
 *
 * Usage: npm run dev [-- --with-ocr] [-- --no-turbo]
 */
import concurrently from "concurrently";
import { loadBackendEnv, deriveInfraEnv, APP_PORTS } from "./lib/env.mjs";
import { composeUp, prepareDatabase, seedAdmin } from "./lib/infra.mjs";
import { ensureAppDependencies } from "./lib/deps.mjs";
import { BACKEND_DIR, WEB_DIR, ADMIN_DIR } from "./lib/paths.mjs";
import { log, fail } from "./lib/process.mjs";

const args = new Set(process.argv.slice(2));
const withOcr = args.has("--with-ocr");
const useTurbopack = !args.has("--no-turbo");

async function main() {
  const backendEnv = loadBackendEnv();
  const infraEnv = deriveInfraEnv(backendEnv);

  await ensureAppDependencies();
  await composeUp(infraEnv, { withOcr });
  await prepareDatabase(backendEnv.DATABASE_URL);
  await seedAdmin(backendEnv.DATABASE_URL, {
    email: backendEnv.ADMIN_SEED_EMAIL,
    password: backendEnv.ADMIN_SEED_PASSWORD,
  });

  const apiUrl = `http://localhost:${APP_PORTS.backend}/api`;
  // The admin app stays on webpack: Turbopack in Next 15.0.0 fails to load its
  // next/font/google stylesheets ("Error while requesting resource") and every page 500s.
  const nextDev = (port, { turbopack }) => `npx next dev ${turbopack && useTurbopack ? "--turbo " : ""}-p ${port}`;

  log(`Backend  -> http://localhost:${APP_PORTS.backend}`);
  log(`Web      -> http://localhost:${APP_PORTS.web}`);
  log(`Admin    -> http://localhost:${APP_PORTS.admin}`);

  const { result } = concurrently(
    [
      { name: "api", command: "npm run dev", cwd: BACKEND_DIR, prefixColor: "magenta", env: { PORT: String(APP_PORTS.backend) } },
      { name: "web", command: nextDev(APP_PORTS.web, { turbopack: true }), cwd: WEB_DIR, prefixColor: "green", env: { NEXT_PUBLIC_API_URL: apiUrl } },
      { name: "admin", command: nextDev(APP_PORTS.admin, { turbopack: false }), cwd: ADMIN_DIR, prefixColor: "blue", env: { NEXT_PUBLIC_API_URL: apiUrl } },
    ],
    { killOthersOn: ["failure"], restartTries: 0 },
  );

  await result;
}

main().catch((error) => {
  if (Array.isArray(error)) {
    // concurrently rejects with the close events of the processes that failed.
    fail("A service exited unexpectedly; all services were stopped.");
  } else {
    fail(error.message);
  }
  process.exit(1);
});
