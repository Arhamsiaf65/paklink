import { test, expect, type APIRequestContext } from "@playwright/test";
import { bearer, registerUser, signIn } from "../../support/users";
import { payWithTestCard, stripeTestKey } from "../../support/stripe";
import { E2E_URLS } from "../../support/env";
import { asPlatformAdmin } from "../../support/admin";

const DELIVERY_ADDRESS = "House 1, Street 2, Lahore";

async function stickerCount(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get("/api/stickers", { headers: bearer(token) });
  expect(response.status()).toBe(200);
  return (await response.json()).stickers.length;
}

test.describe("Sticker orders", () => {
  let token: string;

  test.beforeEach(async ({ request }) => {
    token = await signIn(request, await registerUser(request));
  });

  test("cash-on-delivery order is recorded but cannot be self-confirmed", async ({ request }) => {
    const created = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "PRO", quantity: 2, deliveryAddress: DELIVERY_ADDRESS, paymentMethod: "COD" },
    });
    expect(created.status(), await created.text()).toBe(201);
    const { order } = await created.json();
    // Rs 1,200 per Pro sticker, as on the pricing page.
    expect(order).toMatchObject({ status: "PENDING", paymentMethod: "COD", quantity: 2, totalAmount: 2_400 });

    // Regression: this used to mark the order PAID and hand out free stickers.
    const confirm = await request.post(`/api/orders/${order.id}/confirm`, { headers: bearer(token) });
    expect(confirm.status()).toBe(400);
    expect(await stickerCount(request, token)).toBe(0);

    const orders = await (await request.get("/api/orders", { headers: bearer(token) })).json();
    expect(orders.orders).toEqual([expect.objectContaining({ id: order.id, status: "PENDING" })]);
  });

  test("platform staff confirm a cash order once, which issues its stickers", async ({ request, playwright }) => {
    const created = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "SIMPLE", quantity: 3, deliveryAddress: DELIVERY_ADDRESS, paymentMethod: "COD" },
    });
    const { order } = await created.json();
    const confirmUrl = `/api/admin/orders/${order.id}/confirm-cash`;

    // A regular user's token is not a platform-admin token.
    expect((await request.patch(confirmUrl, { headers: bearer(token) })).status()).toBe(401);

    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      const confirmed = await adminApi.patch(confirmUrl, { headers });
      expect(confirmed.status(), await confirmed.text()).toBe(200);
      expect((await confirmed.json()).order.status).toBe("PAID");
      // Confirming twice must not issue a second batch.
      expect((await adminApi.patch(confirmUrl, { headers })).status()).toBe(409);
    });
    expect(await stickerCount(request, token)).toBe(3);
  });

  test("the family pack is four Pro stickers for Rs 4,000", async ({ request }) => {
    const created = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "FAMILY", quantity: 1, deliveryAddress: DELIVERY_ADDRESS, paymentMethod: "COD" },
    });
    expect(created.status(), await created.text()).toBe(201);
    expect((await created.json()).order).toMatchObject({ plan: "PRO", quantity: 4, totalAmount: 4_000 });
  });

  test("rejects invalid order input", async ({ request }) => {
    const response = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "GOLD", quantity: 0, deliveryAddress: "", paymentMethod: "BITCOIN" },
    });
    expect(response.status()).toBe(400);
  });

  test("a user cannot confirm someone else's order", async ({ request, playwright }) => {
    const created = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "SIMPLE", quantity: 1, deliveryAddress: DELIVERY_ADDRESS, paymentMethod: "COD" },
    });
    const { order } = await created.json();

    const strangerContext = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    const strangerToken = await signIn(strangerContext, await registerUser(strangerContext));
    const response = await strangerContext.post(`/api/orders/${order.id}/confirm`, { headers: bearer(strangerToken) });
    expect(response.status()).toBe(403);
    await strangerContext.dispose();
  });

  test.describe("card payments (Stripe test mode)", () => {
    test.skip(!stripeTestKey(), "No Stripe test key (sk_test_...) in be/.env");

    test("stickers are issued only after Stripe confirms the payment", async ({ request }) => {
      const created = await request.post("/api/orders", {
        headers: bearer(token),
        data: { plan: "SIMPLE", quantity: 3, deliveryAddress: DELIVERY_ADDRESS, paymentMethod: "STRIPE" },
      });
      expect(created.status(), await created.text()).toBe(201);
      const { order, clientSecret } = await created.json();
      expect(clientSecret).toMatch(/^pi_.+_secret_.+/);

      // Regression: confirming without paying used to succeed.
      const early = await request.post(`/api/orders/${order.id}/confirm`, { headers: bearer(token) });
      expect(early.status()).toBe(402);
      expect(await stickerCount(request, token)).toBe(0);

      await payWithTestCard(clientSecret);

      const confirm = await request.post(`/api/orders/${order.id}/confirm`, { headers: bearer(token) });
      expect(confirm.status(), await confirm.text()).toBe(200);
      expect((await confirm.json()).order.status).toBe("PAID");
      expect(await stickerCount(request, token)).toBe(3);

      // Confirming twice must not issue a second batch of stickers.
      const again = await request.post(`/api/orders/${order.id}/confirm`, { headers: bearer(token) });
      expect(again.status()).toBe(200);
      expect((await again.json()).message).toBe("Order already paid");
      expect(await stickerCount(request, token)).toBe(3);
    });
  });
});
