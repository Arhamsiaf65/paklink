import { test, expect, type APIRequestContext } from "@playwright/test";
import { bearer, createActor, type Actor } from "../../support/users";
import { readOtp } from "../../support/otp";
import { approveAsAdmin, confirmEntry, createEvent, newDriverPhone, requestEntry } from "../../support/events";

const registerUrl = (publicToken: string) => `/api/public/events/${publicToken}/registrations`;

const requestRegistration = (request: APIRequestContext, publicToken: string, data: { plateNumber: string; phoneNumber: string; rememberDriver?: boolean }) =>
  request.post(registerUrl(publicToken), { data });

const confirmRegistration = (request: APIRequestContext, publicToken: string, registrationId: string, code: string) =>
  request.post(`${registerUrl(publicToken)}/confirm`, { data: { registrationId, code } });

/** The whole QR flow: scan, enter plate and number, read the code off the phone. */
async function registerByQr(request: APIRequestContext, publicToken: string, plateNumber: string, phoneNumber = newDriverPhone()) {
  const requested = await requestRegistration(request, publicToken, { plateNumber, phoneNumber });
  expect(requested.status(), await requested.text()).toBe(200);
  const { registrationId } = (await requested.json()).data;
  const confirmed = await confirmRegistration(request, publicToken, registrationId, await readOtp(phoneNumber, "event-entry"));
  expect(confirmed.status(), await confirmed.text()).toBe(201);
  return { phoneNumber };
}

test.describe("Drivers registering by scanning the event QR code", () => {
  let organizer: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Registration Organizer" });
  });
  test.afterEach(async () => {
    await organizer.api.dispose();
  });

  test("a registered driver is recognised at the gate and admitted with one tap, no code", async ({ request, playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    await approveAsAdmin(playwright, event.id);
    await registerByQr(request, event.publicToken, "LEA-4729");

    const vehicles = (await (await organizer.api.get(`/api/admin/events/${event.id}/vehicles`, { headers: bearer(organizer.token) })).json()).data.vehicles;
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0]).toMatchObject({ plateNumber: "LEA-4729", source: "SELF_REGISTERED", entryStatus: "EXPECTED" });
    expect(vehicles[0].contactVerifiedAt).not.toBeNull();

    // At the gate the plate is enough: no phone number to type and no code to wait for.
    const atGate = await requestEntry(organizer, event.id, { plateNumber: "lea 4729" });
    const outcome = (await atGate.json()).data;
    expect(outcome).toMatchObject({ status: "recognised", via: "pre_registered" });

    const admitted = await confirmEntry(organizer, event.id, outcome.entryId);
    expect(admitted.status(), await admitted.text()).toBe(201);
    expect((await admitted.json()).data.vehicle).toMatchObject({ entryStatus: "ENTERED", source: "SELF_REGISTERED", slot: { label: "A-1-01" } });

    const after = (await (await organizer.api.get(`/api/admin/events/${event.id}/vehicles`, { headers: bearer(organizer.token) })).json()).data.vehicles;
    expect(after, "the registration is the visit: no second row").toHaveLength(1);
  });

  test("the previous flow still works: an unregistered car is admitted at the gate with a code", async ({ request, playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    await approveAsAdmin(playwright, event.id);
    await registerByQr(request, event.publicToken, "LEA-4729");

    const walkIn = await requestEntry(organizer, event.id, { plateNumber: "LEB-1234" });
    expect((await walkIn.json()).data).toEqual({ status: "phone_needed" });
  });

  test("refuses a wrong or reused code, a duplicate car, bad details and events that are not taking registrations", async ({ request, playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    const notApproved = await requestRegistration(request, event.publicToken, { plateNumber: "LEA-4729", phoneNumber: newDriverPhone() });
    expect(notApproved.status(), "a draft event takes no registrations").toBe(409);

    await approveAsAdmin(playwright, event.id);
    const phone = newDriverPhone();
    const requested = await requestRegistration(request, event.publicToken, { plateNumber: "LEA-4729", phoneNumber: phone });
    const { registrationId } = (await requested.json()).data;
    const code = await readOtp(phone, "event-entry");
    expect((await confirmRegistration(request, event.publicToken, registrationId, code === "000000" ? "111111" : "000000")).status(), "wrong code").toBe(400);
    expect((await confirmRegistration(request, event.publicToken, registrationId, code)).status(), "right code").toBe(201);
    expect((await confirmRegistration(request, event.publicToken, registrationId, code)).status(), "reused").toBe(410);

    const duplicate = await requestRegistration(request, event.publicToken, { plateNumber: "lea 4729", phoneNumber: newDriverPhone() });
    expect(duplicate.status()).toBe(409);
    expect((await requestRegistration(request, event.publicToken, { plateNumber: "LEB-1", phoneNumber: "12345" })).status()).toBe(400);
    expect((await requestRegistration(request, event.publicToken, { plateNumber: "A", phoneNumber: newDriverPhone() })).status()).toBe(400);
    expect((await requestRegistration(request, "no-such-event", { plateNumber: "LEB-1234", phoneNumber: newDriverPhone() })).status()).toBe(404);
  });
});
