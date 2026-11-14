import { test as base, type APIRequestContext } from "@playwright/test";
import { E2E_URLS } from "./env";

/**
 * Browser projects use the web/admin app as baseURL, so they get a separate request
 * context bound to the backend for arranging test data through the real API.
 */
export const test = base.extend<{ backend: APIRequestContext }>({
  backend: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    await use(context);
    await context.dispose();
  },
});

export { expect } from "@playwright/test";
