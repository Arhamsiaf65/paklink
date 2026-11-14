import { randomBytes } from "node:crypto";
import { loadBackendEnv, deriveInfraEnv, toIsolatedDatabaseUrl, APP_PORTS } from "./env.mjs";
import { composeUp, dropDisposableDatabase, prepareDatabase, seedAdmin, seedDemoWorld, waitForPortsFree } from "./infra.mjs";
import { ensureAppDependencies } from "./deps.mjs";
import { ROOT_DIR } from "./paths.mjs";
import { log, run } from "./process.mjs";

/** Card-payment tests confirm real PaymentIntents, so they only ever get a Stripe *test* key. */
const stripeTestKeyFrom = (backendEnv) => {
  const key = backendEnv.STRIPE_SECRET_KEY ?? "";
  return key.startsWith("sk_test_") ? key : "";
};

/**
 * Runs Playwright against a real stack on an isolated database:
 *   Docker (postgres, redis[, ocr]) -> "<db>_<databaseSuffix>" -> admin seed -> Playwright.
 *
 * The E2E suite uses "<db>_e2e", which is never wiped (every test makes uniquely named data).
 * The demo recorder uses "<db>_demo", recreated each time and filled with a seeded world.
 */
export async function runPlaywrightOnStack({
  playwrightArgs = [],
  withOcr = false,
  databaseSuffix = "e2e",
  freshDemoWorld = false,
  admin = {
    email: "e2e-admin@parklink.test",
    // Throwaway credentials: generated per run, live only in the disposable database.
    password: randomBytes(18).toString("base64url"),
  },
  env = {},
} = {}) {
  const backendEnv = loadBackendEnv();
  const infraEnv = deriveInfraEnv(backendEnv);
  const databaseUrl = toIsolatedDatabaseUrl(backendEnv.DATABASE_URL, databaseSuffix);
  // Stripe webhook payloads are signed with this, exactly as Stripe would.
  const stripeWebhookSecret = `whsec_e2e_${randomBytes(24).toString("hex")}`;

  await ensureAppDependencies();
  await composeUp(infraEnv, { withOcr });
  if (freshDemoWorld) await dropDisposableDatabase(infraEnv, databaseUrl);
  await prepareDatabase(databaseUrl);
  await seedAdmin(databaseUrl, admin);
  if (freshDemoWorld) await seedDemoWorld(databaseUrl);

  await waitForPortsFree(Object.values(APP_PORTS));
  log("Running Playwright...");
  await run("npx", ["playwright", "test", "--config", "e2e/playwright.config.ts", ...playwrightArgs], {
    cwd: ROOT_DIR,
    env: {
      E2E_DATABASE_URL: databaseUrl,
      E2E_REDIS_URL: backendEnv.REDIS_URL,
      E2E_ADMIN_EMAIL: admin.email,
      E2E_ADMIN_PASSWORD: admin.password,
      E2E_STRIPE_SECRET_KEY: stripeTestKeyFrom(backendEnv),
      E2E_STRIPE_WEBHOOK_SECRET: stripeWebhookSecret,
      E2E_OCR_ENABLED: withOcr ? "1" : "",
      E2E_OCR_URL: `http://localhost:${infraEnv.OCR_PORT}`,
      ...env,
    },
  });
}
