import { existsSync } from "node:fs";
import path from "node:path";
import { APP_DIRS } from "./paths.mjs";
import { log, run } from "./process.mjs";

/** Installs each app's dependencies on first run (fresh clone / new machine). */
export async function ensureAppDependencies() {
  for (const dir of APP_DIRS) {
    if (existsSync(path.join(dir, "node_modules"))) continue;
    log(`Installing dependencies in ${path.basename(dir)}...`);
    await run("npm", ["install"], { cwd: dir });
  }
}
