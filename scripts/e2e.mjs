#!/usr/bin/env node
/**
 * Runs the full end-to-end suite against a real stack:
 *   Docker (postgres, redis) -> isolated "<db>_e2e" database -> E2E admin seed -> Playwright.
 * Every test creates its own uniquely named data, so the E2E database is never wiped.
 * Playwright itself boots the backend, web and admin apps (see e2e/playwright.config.ts).
 *
 * Usage: npm run test:e2e [-- --with-ocr] [-- <playwright args>]   e.g. npm run test:e2e -- --project=api
 *   --with-ocr  also start the PaddleOCR container and run the plate-recognition test
 */
import { runPlaywrightOnStack } from "./lib/e2e-run.mjs";
import { fail } from "./lib/process.mjs";

const OCR_FLAG = "--with-ocr";

const cliArgs = process.argv.slice(2);

runPlaywrightOnStack({
  withOcr: cliArgs.includes(OCR_FLAG),
  playwrightArgs: cliArgs.filter((arg) => arg !== OCR_FLAG),
}).catch((error) => {
  fail(error.message);
  process.exit(1);
});
