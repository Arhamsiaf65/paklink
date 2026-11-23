import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { bearer, type Actor } from "./users";
import { asPlatformAdmin } from "./admin";

export interface IssuedSticker {
  id: string;
  code: string;
  status: string;
}

/**
 * Stickers are only issued by a paid order. The quickest real path is a cash-on-delivery
 * order that platform staff confirm, exactly as the admin panel does.
 */
export async function issueStickers(
  playwright: PlaywrightWorkerArgs["playwright"],
  request: APIRequestContext,
  token: string,
  { plan = "PRO", quantity = 1 }: { plan?: "SIMPLE" | "PRO" | "PREMIUM"; quantity?: number } = {},
): Promise<IssuedSticker[]> {
  const created = await request.post("/api/orders", {
    headers: bearer(token),
    data: { plan, quantity, deliveryAddress: "House 1, Street 2, Lahore", paymentMethod: "COD" },
  });
  expect(created.status(), await created.text()).toBe(201);
  const orderId: string = (await created.json()).order.id;

  await asPlatformAdmin(playwright, async (adminApi, headers) => {
    const confirmed = await adminApi.patch(`/api/admin/orders/${orderId}/confirm-cash`, { headers });
    expect(confirmed.status(), await confirmed.text()).toBe(200);
    // Stickers can only be activated once the parcel has arrived: print, dispatch and deliver it as the admin would.
    for (const [step, data] of [["printed", undefined], ["dispatch", { courier: "TCS", trackingNumber: "100200300" }], ["delivered", undefined]] as const) {
      const moved = await adminApi.post(`/api/admin/orders/${orderId}/${step}`, { headers, data });
      expect(moved.status(), await moved.text()).toBe(200);
    }
  });

  const stickers = await request.get("/api/stickers", { headers: bearer(token) });
  return (await stickers.json()).stickers as IssuedSticker[];
}

/** Registers a vehicle for `owner` and puts a freshly issued, active sticker on it. */
export async function stickerOnNewVehicle(
  playwright: PlaywrightWorkerArgs["playwright"],
  owner: Actor,
  plate = `ST-${Date.now().toString(36).toUpperCase()}`,
): Promise<{ sticker: IssuedSticker; plate: string }> {
  const asset = await owner.api.post("/api/assets/vehicle", {
    headers: bearer(owner.token),
    data: { name: "Daily Car", registrationNumber: plate },
  });
  expect(asset.status(), await asset.text()).toBe(201);
  const assetId: string = (await asset.json()).asset.id;

  const [sticker] = await issueStickers(playwright, owner.api, owner.token);
  const activate = await owner.api.post(`/api/stickers/${sticker.id}/activate`, { headers: bearer(owner.token) });
  expect(activate.status(), await activate.text()).toBe(200);
  const attach = await owner.api.post(`/api/stickers/${sticker.id}/attach`, { headers: bearer(owner.token), data: { assetId } });
  expect(attach.status(), await attach.text()).toBe(200);
  return { sticker, plate };
}
