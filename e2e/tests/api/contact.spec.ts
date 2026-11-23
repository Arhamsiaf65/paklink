import { test, expect, type APIRequestContext } from "@playwright/test";
import { E2E_URLS } from "../../support/env";
import { bearer, createActor, type Actor } from "../../support/users";
import { stickerOnNewVehicle } from "../../support/stickers";
import { waitForSms } from "../../support/otp";
import { HOUR, approveAsAdmin, createEvent, reportIncident, uniqueCode } from "../../support/events";

const OWNER_LINK = /\/contact\/o\/([a-f0-9]{64})/;

const loadSession = (request: APIRequestContext, token: string) => request.get(`/api/contact-session/session/${token}`);

test.describe("Anonymous contact sessions", () => {
  let owner: Actor;

  test.beforeEach(async ({ playwright }) => {
    owner = await createActor(playwright, { displayName: "Contact Owner" });
  });

  test.afterEach(async () => {
    await owner.api.dispose();
  });

  test("a stranger scanning a sticker opens a chat the owner can answer from the SMS link", async ({ request, playwright }) => {
    const { sticker, plate } = await stickerOnNewVehicle(playwright, owner);

    const initiated = await request.post("/api/contact-session/initiate", {
      data: { identifier: sticker.code, customMessage: "Your car is blocking my driveway" },
    });
    expect(initiated.status(), await initiated.text()).toBe(200);
    const scannerToken: string = (await initiated.json()).scannerToken;

    const scannerSession = await loadSession(request, scannerToken);
    expect(scannerSession.status(), await scannerSession.text()).toBe(200);
    expect(await scannerSession.json()).toMatchObject({ role: "SCANNER", vehicle: { registrationNumber: plate } });

    const [, ownerToken] = await waitForSms(owner.user.phoneNumber, OWNER_LINK);
    const ownerSession = await loadSession(request, ownerToken);
    expect(ownerSession.status(), await ownerSession.text()).toBe(200);
    const ownerView = await ownerSession.json();
    expect(ownerView.role).toBe("OWNER");
    expect(ownerView.messages.map((m: { content: string }) => m.content)).toEqual(["Your car is blocking my driveway"]);
  });

  test("each scanner gets a private chat: strangers never see each other's messages", async ({ request, playwright }) => {
    const { sticker } = await stickerOnNewVehicle(playwright, owner);
    const scanner = async (message: string) => {
      const context = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
      const initiated = await context.post("/api/contact-session/initiate", { data: { identifier: sticker.code, customMessage: message } });
      expect(initiated.status(), await initiated.text()).toBe(200);
      return { context, token: (await initiated.json()).scannerToken as string };
    };

    const a = await scanner("A: my secret message");
    const b = await scanner("B: hello from someone else");
    const c = await scanner("C: and a third person");
    expect(new Set([a.token, b.token, c.token]).size).toBe(3);

    const contentsSeenBy = async (token: string) => {
      const session = await loadSession(request, token);
      expect(session.status(), await session.text()).toBe(200);
      return (await session.json()).messages.map((m: { content: string }) => m.content);
    };
    expect(await contentsSeenBy(a.token)).toEqual(["A: my secret message"]);
    expect(await contentsSeenBy(b.token)).toEqual(["B: hello from someone else"]);
    expect(await contentsSeenBy(c.token)).toEqual(["C: and a third person"]);

    await Promise.all([a.context.dispose(), b.context.dispose(), c.context.dispose()]);
  });

  test("an owner's block follows the scanner's browser to its next scan, but not other people", async ({ playwright }) => {
    const { sticker } = await stickerOnNewVehicle(playwright, owner);
    const initiate = (context: APIRequestContext) => context.post("/api/contact-session/initiate", { data: { identifier: sticker.code, customMessage: "hello" } });

    const troublemaker = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await initiate(troublemaker)).status()).toBe(200);
    const [, ownerToken] = await waitForSms(owner.user.phoneNumber, OWNER_LINK);
    expect((await troublemaker.post(`/api/contact-session/session/${ownerToken}/block`)).status()).toBe(204);

    // Same browser (same cookies), scanning the same sticker again: refused.
    const again = await initiate(troublemaker);
    expect(again.status(), await again.text()).toBe(403);

    // Someone else, on another device, is unaffected.
    const stranger = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    expect((await initiate(stranger)).status()).toBe(200);
    await Promise.all([troublemaker.dispose(), stranger.dispose()]);
  });

  test("a sticker cannot be flooded with conversations", async ({ playwright }) => {
    const { sticker } = await stickerOnNewVehicle(playwright, owner);
    const open = () =>
      playwright.request.newContext({ baseURL: E2E_URLS.backend }).then(async (context) => {
        const response = await context.post("/api/contact-session/initiate", { data: { identifier: sticker.code, customMessage: "hi" } });
        await context.dispose();
        return response.status();
      });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push(await open());
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(statuses[5]).toBe(429);
  });

  test("an event incident report opens a chat for the reporter and the driver", async ({ request, playwright }) => {
    const event = await createEvent(owner, { startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + HOUR) });
    const code = uniqueCode();
    const registered = await owner.api.post(`/api/admin/events/${event.id}/vehicles`, {
      headers: bearer(owner.token),
      data: { vehicleCode: code, plateNumber: "LEA-4729", eventPhone: owner.user.phoneNumber },
    });
    expect(registered.status(), await registered.text()).toBe(201);
    await approveAsAdmin(playwright, event.id);

    const report = await reportIncident(request, event.publicToken, code);
    expect(report.status(), await report.text()).toBe(201);
    const reporterToken: string = (await report.json()).data.reporterToken;

    // Regression: incident chats have no sticker, and loading them used to fail with a 500.
    const reporterSession = await loadSession(request, reporterToken);
    expect(reporterSession.status(), await reporterSession.text()).toBe(200);
    expect(await reporterSession.json()).toMatchObject({ role: "SCANNER", vehicle: { registrationNumber: "LEA-4729" } });

    const [, driverToken] = await waitForSms(owner.user.phoneNumber, OWNER_LINK);
    const driverSession = await loadSession(request, driverToken);
    expect(driverSession.status(), await driverSession.text()).toBe(200);
    expect((await driverSession.json()).role).toBe("OWNER");
  });
});
