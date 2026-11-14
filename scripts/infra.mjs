#!/usr/bin/env node
/**
 * Manage ParkLink's Docker services on their own.
 *   up     start postgres + redis and sync the schema
 *   down   stop and remove the containers (data volumes are kept)
 *   reset  remove containers AND data volumes (destroys local data)
 */
import { loadBackendEnv, deriveInfraEnv } from "./lib/env.mjs";
import { composeUp, composeDown, prepareDatabase } from "./lib/infra.mjs";
import { log, fail } from "./lib/process.mjs";

const COMMANDS = {
  up: async (backendEnv, infraEnv) => {
    await composeUp(infraEnv, { withOcr: process.argv.includes("--with-ocr") });
    await prepareDatabase(backendEnv.DATABASE_URL);
  },
  down: async (_backendEnv, infraEnv) => {
    await composeDown(infraEnv);
    log("Containers stopped. Data volumes kept.");
  },
  reset: async (_backendEnv, infraEnv) => {
    await composeDown(infraEnv, { removeVolumes: true });
    log("Containers and data volumes removed.");
  },
};

async function main() {
  const command = process.argv[2];
  const handler = COMMANDS[command];
  if (!handler) {
    throw new Error(`Unknown command "${command}". Use one of: ${Object.keys(COMMANDS).join(", ")}`);
  }
  const backendEnv = loadBackendEnv();
  await handler(backendEnv, deriveInfraEnv(backendEnv));
}

main().catch((error) => {
  fail(error.message);
  process.exit(1);
});
