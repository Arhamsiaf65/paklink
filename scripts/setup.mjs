#!/usr/bin/env node
/** First-time setup: installs every app's dependencies and the Playwright browser. */
import { ensureAppDependencies } from "./lib/deps.mjs";
import { ROOT_DIR } from "./lib/paths.mjs";
import { log, fail, run } from "./lib/process.mjs";

async function main() {
  await ensureAppDependencies();
  log("Installing Playwright Chromium...");
  await run("npx", ["playwright", "install", "chromium"], { cwd: ROOT_DIR });
  log("Setup complete. Run `npm run dev` to start everything.");
}

main().catch((error) => {
  fail(error.message);
  process.exit(1);
});
