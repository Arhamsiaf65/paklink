import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { bearer } from "./users";
import { e2eAdminCredentials, E2E_URLS } from "./env";

/** Runs `action` as the seeded platform admin in its own request context. */
export async function asPlatformAdmin<T>(
  playwright: PlaywrightWorkerArgs["playwright"],
  action: (adminApi: APIRequestContext, headers: Record<string, string>) => Promise<T>,
): Promise<T> {
  const adminApi = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
  try {
    const login = await adminApi.post("/api/admin-auth/login", { data: e2eAdminCredentials() });
    expect(login.status(), await login.text()).toBe(200);
    const adminToken: string = (await login.json()).data.token;
    return await action(adminApi, bearer(adminToken));
  } finally {
    await adminApi.dispose();
  }
}
