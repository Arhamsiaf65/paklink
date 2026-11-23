import { test, expect } from "@playwright/test";
import { E2E_URLS } from "../../support/env";
import { bearer, createActor } from "../../support/users";
import { asPlatformAdmin } from "../../support/admin";

const REPORTS = ["summary", "orders", "fulfilment", "users", "events", "support"] as const;

test.describe("Admin PDF reports", () => {
  test("every report downloads as a real PDF, with or without a period", async ({ playwright }) => {
    // Something to report on: a user with a cash order.
    const customer = await createActor(playwright, { displayName: "Report Customer" });
    const order = await customer.api.post("/api/orders", { headers: bearer(customer.token), data: { plan: "PRO", quantity: 2, deliveryAddress: "House 1, Lahore", paymentMethod: "COD" } });
    expect(order.status()).toBe(201);

    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      for (const type of REPORTS) {
        for (const query of ["", "?from=2020-01-01&to=2099-12-31"]) {
          const response = await adminApi.get(`/api/admin/reports/${type}${query}`, { headers });
          expect(response.status(), `${type}${query}: ${await response.text().catch(() => "")}`).toBe(200);
          expect(response.headers()["content-type"]).toContain("application/pdf");
          expect(response.headers()["content-disposition"]).toContain(`paklink-`);
          const body = await response.body();
          expect(body.subarray(0, 5).toString()).toBe("%PDF-");
          expect(body.length).toBeGreaterThan(1500);
        }
      }
      expect((await adminApi.get("/api/admin/reports/nonsense", { headers })).status()).toBe(404);
      expect((await adminApi.get("/api/admin/reports/orders?from=yesterday", { headers })).status()).toBe(400);
      expect((await adminApi.get("/api/admin/reports/orders?from=2026-12-01&to=2026-01-01", { headers })).status()).toBe(400);
    });
    await customer.api.dispose();

    const anonymous = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await anonymous.get("/api/admin/reports/orders")).status()).toBe(401);
    await anonymous.dispose();
  });
});
