import { test, expect, type APIRequestContext } from "@playwright/test";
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
