import { test, expect, type APIRequestContext } from "@playwright/test";
import { e2eAdminCredentials } from "../../support/env";
import { bearer, registerUser, signIn } from "../../support/users";

async function adminLogin(request: APIRequestContext): Promise<string> {
  const response = await request.post("/api/admin-auth/login", { data: e2eAdminCredentials() });
  expect(response.status(), await response.text()).toBe(200);
  const body = await response.json();
  expect(body.data.user.systemRole).toBe("ADMIN");
  return body.data.token as string;
}

test.describe("Platform admin API", () => {
  test("admin logs in and reads stats, users, orders and queries", async ({ request }) => {
    const user = await registerUser(request);
    const token = await adminLogin(request);

    const stats = await request.get("/api/admin/stats", { headers: bearer(token) });
    expect(stats.status()).toBe(200);
    const statsBody = await stats.json();
    expect(statsBody).toEqual(
      expect.objectContaining({
        totalUsers: expect.any(Number),
        totalOrders: expect.any(Number),
        totalAssets: expect.any(Number),
        pendingQueries: expect.any(Number),
      }),
    );
    expect(statsBody.totalUsers).toBeGreaterThanOrEqual(1);

    const users = await request.get("/api/admin/users", { headers: bearer(token) });
    expect(users.status()).toBe(200);
    const phoneNumbers = (await users.json()).map((u: { phoneNumber: string }) => u.phoneNumber);
    expect(phoneNumbers).toContain(user.phoneNumber);

    for (const path of ["/api/admin/orders", "/api/admin/queries"]) {
      const response = await request.get(path, { headers: bearer(token) });
      expect(response.status(), path).toBe(200);
      expect(Array.isArray(await response.json())).toBeTruthy();
    }
  });

  test("the overview counts today's orders and pending reviews in Pakistan time", async ({ request }) => {
    const user = await registerUser(request);
    const userToken = await signIn(request, user);
    const order = await request.post("/api/orders", {
      headers: bearer(userToken),
      data: { plan: "SIMPLE", quantity: 2, deliveryAddress: "Gulberg III, Lahore", paymentMethod: "COD" },
    });
    expect(order.status(), await order.text()).toBe(201);
    const orderId: string = (await order.json()).order.id;

    const login = await request.post("/api/admin-auth/login", { data: e2eAdminCredentials() });
    const adminToken: string = (await login.json()).data.token;
    const overview = await request.get("/api/admin/overview", { headers: bearer(adminToken) });
    expect(overview.status(), await overview.text()).toBe(200);
    const body = await overview.json();
    expect(body.today.orders).toBeGreaterThanOrEqual(1);
    expect(body.awaitingReview.cashOrders).toBeGreaterThanOrEqual(1);
    expect(body.recentOrders[0]).toMatchObject({ id: orderId, totalAmount: 1_000, status: "PENDING" });
  });

  test("rejects a wrong admin password", async ({ request }) => {
    const { email } = e2eAdminCredentials();
    const response = await request.post("/api/admin-auth/login", { data: { email, password: "not-the-password" } });
    expect(response.status()).toBe(401);
  });

  test("admin routes reject anonymous callers", async ({ request }) => {
    expect((await request.get("/api/admin/stats")).status()).toBe(401);
  });

  test("a regular user's token cannot reach admin routes", async ({ request }) => {
    const user = await registerUser(request);
    const userToken = await signIn(request, user);
    const response = await request.get("/api/admin/users", { headers: bearer(userToken) });
    expect(response.status()).toBe(401);
  });
});
