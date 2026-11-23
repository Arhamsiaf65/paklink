import { test, expect } from "@playwright/test";
import { bearer, createActor, type Actor } from "../../support/users";
import { issueStickers } from "../../support/stickers";
import { asPlatformAdmin } from "../../support/admin";

test.describe("Sticker and order rules", () => {
  let owner: Actor;

  test.beforeEach(async ({ playwright }) => {
    owner = await createActor(playwright, { displayName: "Rule Owner" });
  });

  test.afterEach(async () => {
    await owner.api.dispose();
  });

  const addVehicle = async (plate: string) => {
    const response = await owner.api.post("/api/assets/vehicle", { headers: bearer(owner.token), data: { name: `Car ${plate}`, registrationNumber: plate } });
    expect(response.status(), await response.text()).toBe(201);
    return (await response.json()).asset.id as string;
  };

  const activate = (stickerId: string) => owner.api.post(`/api/stickers/${stickerId}/activate`, { headers: bearer(owner.token) });
  const attach = (stickerId: string, assetId: string) => owner.api.post(`/api/stickers/${stickerId}/attach`, { headers: bearer(owner.token), data: { assetId } });

  test("one vehicle carries one sticker", async ({ playwright }) => {
    const [first, second] = await issueStickers(playwright, owner.api, owner.token, { quantity: 2 });
    for (const sticker of [first!, second!]) expect((await activate(sticker.id)).status()).toBe(200);
    const vehicle = await addVehicle(`ONE-${Date.now().toString(36).toUpperCase()}`);

    expect((await attach(first!.id, vehicle)).status()).toBe(200);
    const duplicate = await attach(second!.id, vehicle);
    expect(duplicate.status(), await duplicate.text()).toBe(409);
    expect((await duplicate.json()).message ?? (await duplicate.json()).error).toContain("already has a sticker");

    // After detaching the first, the second may take its place.
    expect((await owner.api.post(`/api/stickers/${first!.id}/detach`, { headers: bearer(owner.token) })).status()).toBe(200);
    expect((await attach(second!.id, vehicle)).status()).toBe(200);
  });

  test("a sticker cannot be activated until its parcel has been delivered", async ({ playwright }) => {
    const order = await owner.api.post("/api/orders", { headers: bearer(owner.token), data: { plan: "PRO", quantity: 1, deliveryAddress: "House 1, Lahore", paymentMethod: "COD" } });
    const orderId: string = (await order.json()).order.id;
    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      expect((await adminApi.patch(`/api/admin/orders/${orderId}/confirm-cash`, { headers })).status()).toBe(200);
    });
    const [sticker] = (await (await owner.api.get("/api/stickers", { headers: bearer(owner.token) })).json()).stickers;
    const early = await activate(sticker.id);
    expect(early.status(), await early.text()).toBe(403);
    expect(sticker.order).toMatchObject({ fulfilment: "NEW" });

    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      expect((await adminApi.post(`/api/admin/orders/${orderId}/printed`, { headers })).status()).toBe(200);
      expect((await adminApi.post(`/api/admin/orders/${orderId}/dispatch`, { headers, data: { courier: "TCS", trackingNumber: "555" } })).status()).toBe(200);
      expect((await adminApi.post(`/api/admin/orders/${orderId}/delivered`, { headers })).status()).toBe(200);
    });
    expect((await activate(sticker.id)).status()).toBe(200);
  });

  test("voice calls come only with Pro and Premium stickers", async ({ playwright }) => {
    const [simple] = await issueStickers(playwright, owner.api, owner.token, { plan: "SIMPLE" });
    const simpleVehicle = await addVehicle(`SMP-${Date.now().toString(36).toUpperCase()}`);
    await activate(simple!.id);
    await attach(simple!.id, simpleVehicle);
    const simpleScan = await owner.api.get(`/api/scan/${simple!.code}`);
    expect((await simpleScan.json()).allowCalls).toBe(false);

    const stickers = await issueStickers(playwright, owner.api, owner.token, { plan: "PRO" });
    const pro = stickers.find((sticker) => sticker.id !== simple!.id)!;
    const proVehicle = await addVehicle(`PRO-${Date.now().toString(36).toUpperCase()}`);
    await activate(pro.id);
    await attach(pro.id, proVehicle);
    expect((await (await owner.api.get(`/api/scan/${pro.code}`)).json()).allowCalls).toBe(true);
  });

  test("a customer can cancel an unpaid order until it is printed", async ({ playwright }) => {
    const place = async () => {
      const response = await owner.api.post("/api/orders", { headers: bearer(owner.token), data: { plan: "SIMPLE", quantity: 2, deliveryAddress: "House 1, Lahore", paymentMethod: "COD" } });
      return (await response.json()).order.id as string;
    };
    const orderId = await place();
    const cancelled = await owner.api.post(`/api/orders/${orderId}/cancel`, { headers: bearer(owner.token) });
    expect(cancelled.status(), await cancelled.text()).toBe(200);
    expect((await cancelled.json()).order.status).toBe("CANCELLED");
    expect((await owner.api.post(`/api/orders/${orderId}/cancel`, { headers: bearer(owner.token) })).status()).toBe(409);

    // A cancelled order has nothing left to print.
    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      const printout = await adminApi.get(`/api/admin/orders/${orderId}/stickers`, { headers });
      expect((await printout.json()).stickers).toHaveLength(0);
      expect((await adminApi.post(`/api/admin/orders/${orderId}/printed`, { headers })).status()).toBe(409);
    });

    // Once printing has started it is too late.
    const printedId = await place();
    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      expect((await adminApi.post(`/api/admin/orders/${printedId}/printed`, { headers })).status()).toBe(200);
    });
    expect((await owner.api.post(`/api/orders/${printedId}/cancel`, { headers: bearer(owner.token) })).status()).toBe(409);

    // Someone else's order cannot be cancelled.
    const stranger = await createActor(playwright, { displayName: "Stranger" });
    const mine = await place();
    expect((await stranger.api.post(`/api/orders/${mine}/cancel`, { headers: bearer(stranger.token) })).status()).toBe(403);
    await stranger.api.dispose();
  });

  test("admin can print several orders in one run and mark them all printed", async ({ playwright }) => {
    const ids: string[] = [];
    for (const quantity of [1, 2]) {
      const response = await owner.api.post("/api/orders", { headers: bearer(owner.token), data: { plan: "PRO", quantity, deliveryAddress: "House 1, Lahore", paymentMethod: "COD", design: quantity === 1 ? "TEAL" : "MIDNIGHT" } });
      ids.push((await response.json()).order.id);
    }
    await asPlatformAdmin(playwright, async (adminApi, headers) => {
      const bulk = await adminApi.post("/api/admin/orders/stickers", { headers, data: { orderIds: ids } });
      expect(bulk.status(), await bulk.text()).toBe(200);
      const { orders } = await bulk.json();
      expect(orders.map((o: { order: { id: string } }) => o.order.id)).toEqual(ids);
      expect(orders.map((o: { stickers: unknown[] }) => o.stickers.length)).toEqual([1, 2]);
      expect(orders.map((o: { order: { design: string } }) => o.order.design)).toEqual(["TEAL", "MIDNIGHT"]);

      expect((await adminApi.post("/api/admin/orders/stickers", { headers, data: { orderIds: [] } })).status()).toBe(400);
      expect((await adminApi.post("/api/admin/orders/stickers", { headers, data: { orderIds: ["00000000-0000-0000-0000-000000000000"] } })).status()).toBe(404);

      const marked = await adminApi.post("/api/admin/orders/printed", { headers, data: { orderIds: ids } });
      expect(await marked.json()).toEqual({ printed: 2, skipped: 0 });
      // Running it again skips what is already printed.
      expect(await (await adminApi.post("/api/admin/orders/printed", { headers, data: { orderIds: ids } })).json()).toEqual({ printed: 0, skipped: 2 });
    });
  });
});
