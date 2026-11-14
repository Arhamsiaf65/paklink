import { test, expect } from "@playwright/test";
import { bearer, createActor, registerUser, signIn } from "../../support/users";
import { issueStickers } from "../../support/stickers";

const uniquePlate = () => `E2E-${Date.now().toString(36).toUpperCase()}`;

test.describe("Vehicle, sticker and public scan flow", () => {
  let token: string;

  test.beforeEach(async ({ request }) => {
    const user = await registerUser(request);
    token = await signIn(request, user);
  });

  test("owner registers a vehicle, activates a sticker and a stranger can scan it", async ({ request, playwright }) => {
    const plate = uniquePlate();

    const created = await request.post("/api/assets/vehicle", {
      headers: bearer(token),
      data: { name: "Daily Car", registrationNumber: plate, make: "Toyota", model: "Corolla", color: "White" },
    });
    expect(created.status(), await created.text()).toBe(201);
    const assetId: string = (await created.json()).asset.id;

    const assets = await request.get("/api/assets", { headers: bearer(token) });
    expect(assets.status()).toBe(200);
    expect((await assets.json()).assets.map((asset: { id: string }) => asset.id)).toContain(assetId);

    const [sticker] = await issueStickers(playwright, request, token);
    expect(sticker.status).toBe("AVAILABLE");

    const activate = await request.post(`/api/stickers/${sticker.id}/activate`, { headers: bearer(token) });
    expect(activate.status(), await activate.text()).toBe(200);

    const attach = await request.post(`/api/stickers/${sticker.id}/attach`, {
      headers: bearer(token),
      data: { assetId },
    });
    expect(attach.status(), await attach.text()).toBe(200);

    // Public, unauthenticated: what a passer-by sees after scanning the QR sticker.
    const scanBySticker = await request.get(`/api/scan/${sticker.code}`);
    expect(scanBySticker.status()).toBe(200);
    const publicDetails = await scanBySticker.json();
    expect(publicDetails).toMatchObject({ id: assetId, type: "VEHICLE", registrationNumber: plate });
    // Owner identity must never leak to the scanner.
    expect(JSON.stringify(publicDetails)).not.toContain("phoneNumber");

    const scanByPlate = await request.get(`/api/scan/${plate}`);
    expect(scanByPlate.status()).toBe(200);
    expect((await scanByPlate.json()).id).toBe(assetId);
  });

  test("privacy settings are applied per asset", async ({ request }) => {
    const created = await request.post("/api/assets/vehicle", {
      headers: bearer(token),
      data: { name: "Quiet Car", registrationNumber: uniquePlate() },
    });
    const assetId: string = (await created.json()).asset.id;

    const update = await request.patch(`/api/assets/${assetId}/settings`, {
      headers: bearer(token),
      data: { allowCalls: false, allowMessages: true, allowEmergencyAlerts: true },
    });
    expect(update.status(), await update.text()).toBe(200);

    const scan = await request.get(`/api/scan/${assetId}`);
    expect(await scan.json()).toMatchObject({ allowCalls: false, allowMessages: true });
  });

  test("duplicate registration numbers are rejected", async ({ request }) => {
    const plate = uniquePlate();
    const first = await request.post("/api/assets/vehicle", {
      headers: bearer(token),
      data: { name: "Car A", registrationNumber: plate },
    });
    expect(first.status()).toBe(201);

    const second = await request.post("/api/assets/vehicle", {
      headers: bearer(token),
      data: { name: "Car B", registrationNumber: plate },
    });
    expect(second.status()).toBe(400);
  });

  test("sticker order quantity is bounded", async ({ request }) => {
    const response = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "SIMPLE", quantity: 50, deliveryAddress: "House 1, Street 2, Lahore", paymentMethod: "COD" },
    });
    expect(response.status()).toBe(400);
  });

  test("stickers cannot be created without a paid order", async ({ request }) => {
    // Regression: this endpoint used to hand any signed-in user free stickers.
    const response = await request.post("/api/stickers/purchase", {
      headers: bearer(token),
      data: { plan: "SIMPLE", quantity: 1 },
    });
    expect(response.status()).toBe(404);
    const stickers = await request.get("/api/stickers", { headers: bearer(token) });
    expect((await stickers.json()).stickers).toHaveLength(0);
  });

  test("a sticker cannot be attached to another user's vehicle", async ({ request, playwright }) => {
    const victim = await createActor(playwright, { displayName: "Victim Owner" });
    const victimAsset = await victim.api.post("/api/assets/vehicle", {
      headers: bearer(victim.token),
      data: { name: "Victim Car", registrationNumber: uniquePlate() },
    });
    const victimAssetId: string = (await victimAsset.json()).asset.id;

    const [sticker] = await issueStickers(playwright, request, token);
    await request.post(`/api/stickers/${sticker.id}/activate`, { headers: bearer(token) });

    // Regression: this used to succeed, routing the victim's scan alerts to the attacker's sticker.
    const attach = await request.post(`/api/stickers/${sticker.id}/attach`, {
      headers: bearer(token),
      data: { assetId: victimAssetId },
    });
    expect(attach.status()).toBe(404);
    await victim.api.dispose();
  });

  test("sticker codes are unique and well-formed", async ({ request, playwright }) => {
    const codes = (await issueStickers(playwright, request, token, { plan: "PRO", quantity: 20 })).map((s) => s.code);
    expect(new Set(codes).size).toBe(20);
    for (const code of codes) expect(code).toMatch(/^PLK-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  test("scanning an unknown code returns 404", async ({ request }) => {
    const response = await request.get("/api/scan/PLK-NOPE-NOPE");
    expect(response.status()).toBe(404);
  });

  test("an owner can delete their asset", async ({ request }) => {
    const created = await request.post("/api/assets/general", {
      headers: bearer(token),
      data: { type: "LUGGAGE", name: "Travel Bag" },
    });
    expect(created.status(), await created.text()).toBe(201);
    const assetId: string = (await created.json()).asset.id;

    const removed = await request.delete(`/api/assets/${assetId}`, { headers: bearer(token) });
    expect(removed.status(), await removed.text()).toBe(200);

    const assets = await (await request.get("/api/assets", { headers: bearer(token) })).json();
    expect(assets.assets.map((asset: { id: string }) => asset.id)).not.toContain(assetId);
  });
});
