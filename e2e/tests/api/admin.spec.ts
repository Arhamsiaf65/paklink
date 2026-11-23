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

  test("a cash order is printable and dispatchable before the cash is collected, and the customer follows it", async ({ request, playwright, baseURL }) => {
    const user = await registerUser(request);
    const userToken = await signIn(request, user);
    const order = await request.post("/api/orders", {
      headers: bearer(userToken),
      data: { plan: "PRO", quantity: 3, deliveryAddress: "Gulberg III, Lahore", paymentMethod: "COD", design: "MIDNIGHT" },
    });
    expect(order.status(), await order.text()).toBe(201);
    const orderId: string = (await order.json()).order.id;
    const adminToken = await adminLogin(request);
    const admin = bearer(adminToken);

    // The stickers exist from the start so the admin can print them; the customer cannot see or use them yet.
    const printable = await request.get(`/api/admin/orders/${orderId}/stickers`, { headers: admin });
    expect(printable.status(), await printable.text()).toBe(200);
    const body = await printable.json();
    expect(body.order).toMatchObject({ id: orderId, quantity: 3, design: "MIDNIGHT", fulfilment: "NEW", deliveryAddress: "Gulberg III, Lahore", user: { phoneNumber: user.phoneNumber } });
    expect(body.stickers).toHaveLength(3);
    for (const sticker of body.stickers as { code: string; plan: string; scanUrl: string }[]) {
      expect(sticker.code).toMatch(/^PLK-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(sticker.plan).toBe("PRO");
      expect(sticker.scanUrl).toMatch(new RegExp(`/scan/${sticker.code}$`));
    }
    const hidden = await playwright.request.newContext({ baseURL });
    expect((await (await hidden.get("/api/stickers", { headers: bearer(userToken) })).json()).stickers).toHaveLength(0);
    const activate = await hidden.post(`/api/stickers/${body.stickers[0].id}/activate`, { headers: bearer(userToken) });
    expect(activate.status()).toBe(403);

    // Printed -> dispatched -> delivered, in that order only.
    const tooEarly = await request.post(`/api/admin/orders/${orderId}/dispatch`, { headers: admin, data: { courier: "TCS", trackingNumber: "123456789" } });
    expect(tooEarly.status()).toBe(409);
    expect((await request.post(`/api/admin/orders/${orderId}/printed`, { headers: admin })).status()).toBe(200);
    const missingTracking = await request.post(`/api/admin/orders/${orderId}/dispatch`, { headers: admin, data: { courier: "TCS", trackingNumber: " " } });
    expect(missingTracking.status()).toBe(400);
    const dispatched = await request.post(`/api/admin/orders/${orderId}/dispatch`, { headers: admin, data: { courier: "TCS", trackingNumber: "123456789" } });
    expect(dispatched.status(), await dispatched.text()).toBe(200);
    expect(await dispatched.json()).toMatchObject({ fulfilment: "DISPATCHED", courier: "TCS", trackingNumber: "123456789" });

    // The customer sees the tracking on their order.
    const mine = (await (await request.get("/api/orders", { headers: bearer(userToken) })).json()).orders;
    expect(mine[0]).toMatchObject({ id: orderId, design: "MIDNIGHT", fulfilment: "DISPATCHED", courier: "TCS", trackingNumber: "123456789" });

    // Cash is collected at the door: delivery and payment are separate steps.
    expect((await request.post(`/api/admin/orders/${orderId}/delivered`, { headers: admin })).status()).toBe(200);
    expect((await request.patch(`/api/admin/orders/${orderId}/confirm-cash`, { headers: admin })).status()).toBe(200);
    expect((await (await hidden.get("/api/stickers", { headers: bearer(userToken) })).json()).stickers).toHaveLength(3);

    // A fresh context: the admin cookie on `request` would otherwise authenticate these calls.
    expect((await hidden.get(`/api/admin/orders/${orderId}/stickers`)).status()).toBe(401);
    expect((await hidden.post(`/api/admin/orders/${orderId}/printed`)).status()).toBe(401);
    await hidden.dispose();
    const missing = await request.get("/api/admin/orders/00000000-0000-0000-0000-000000000000/stickers", { headers: admin });
    expect(missing.status()).toBe(404);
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
