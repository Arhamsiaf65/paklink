import { test, expect, type Browser } from "@playwright/test";
import { bearer, buildTestUser, createActor, signIn, type Actor } from "../../support/users";
import { readOtp, waitForSms } from "../../support/otp";
import { stripeTestKey } from "../../support/stripe";
import { e2eAdminCredentials, E2E_URLS } from "../../support/env";
import {
  HOUR,
  admitCar,
  approveAsAdmin,
  confirmEntry,
  createEvent,
  exitCar,
  newDriverPhone,
  requestEntry,
  eventStatus,
  registerEventVehicle,
  reportIncident,
  uniqueCode,
} from "../../support/events";

test.describe("Event parking", () => {
  let organizer: Actor;
  let outsider: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Event Organizer" });
    outsider = await createActor(playwright, { displayName: "Nosy Outsider" });
  });

  test.afterEach(async () => {
    await organizer.api.dispose();
    await outsider.api.dispose();
  });

  test("organizer creates an event with a parking layout", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [5, 3, 10] });
    // Capacity is the number of spaces drawn: 18. Rs 500 base + Rs 50/h * 4h + Rs 5 * 18 spaces.
    expect(event).toMatchObject({ paymentStatus: "MANUAL_VERIFICATION", price: 790 });

    const listed = await (await organizer.api.get("/api/admin/events", { headers: bearer(organizer.token) })).json();
    expect(listed.data.events.map((e: { id: string }) => e.id)).toContain(event.id);

    const parking = await (await organizer.api.get(`/api/admin/events/${event.id}/parking`, { headers: bearer(organizer.token) })).json();
    const [area] = parking.data.areas;
    expect(parking.data.areas).toHaveLength(1);
    expect(area.slots).toHaveLength(18);
    expect(area.slots[0].label).toBe("A-1-01");
    expect(area.slots.at(-1).label).toBe("A-3-10");

    const noLayout = await organizer.api.post("/api/admin/events", {
      headers: bearer(organizer.token),
      data: { name: "No layout", startsAt: new Date(Date.now() + HOUR).toISOString(), endsAt: new Date(Date.now() + 3 * HOUR).toISOString(), paymentMethod: "COD", areas: [] },
    });
    expect(noLayout.status()).toBe(400);
  });

  test("walk-in cars are admitted with a texted code, parked in order, and exit frees the space", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [2] });

    const first = await admitCar(organizer, event.id, "LEA-4729");
    const second = await admitCar(organizer, event.id, "LEB 1234");
    expect([first.slot?.label, second.slot?.label]).toEqual(["A-1-01", "A-1-02"]);
    expect(first.entryStatus).toBe("ENTERED");

    // The same plate cannot be parked twice, and a full lot refuses the next car before any text is sent.
    const duplicate = await requestEntry(organizer, event.id, { plateNumber: "lea4729", eventPhone: newDriverPhone() });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).error).toContain("A-1-01");
    const full = await requestEntry(organizer, event.id, { plateNumber: "ICT-4417", eventPhone: newDriverPhone() });
    expect(full.status()).toBe(409);

    // Leaving frees the first space, which the next car takes.
    const left = await exitCar(organizer, event.id, first.id);
    expect(left.status(), await left.text()).toBe(200);
    expect((await left.json()).data.vehicle).toMatchObject({ entryStatus: "EXITED", slotId: null });
    expect((await exitCar(organizer, event.id, first.id)).status()).toBe(404);
    const third = await admitCar(organizer, event.id, "ICT-4417");
    expect(third.slot?.label).toBe("A-1-01");

    // The same car can come back after leaving.
    expect((await exitCar(organizer, event.id, third.id)).status()).toBe(200);
    expect((await admitCar(organizer, event.id, "ICT-4417")).slot?.label).toBe("A-1-01");

    const dashboard = (await (await organizer.api.get(`/api/admin/events/${event.id}/dashboard`, { headers: bearer(organizer.token) })).json()).data;
    expect(dashboard.recentEntries.length).toBeGreaterThan(0);
  });

  test("entry needs the driver's number and the right code", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });

    const noPhone = await requestEntry(organizer, event.id, { plateNumber: "LEA-4729" });
    expect(noPhone.status()).toBe(200);
    expect((await noPhone.json()).data).toEqual({ status: "phone_needed" });

    const phone = newDriverPhone();
    const requested = await requestEntry(organizer, event.id, { plateNumber: "LEA-4729", eventPhone: phone });
    const { entryId, status, maskedPhone } = (await requested.json()).data;
    expect(status).toBe("code_sent");
    expect(maskedPhone).not.toContain(phone.slice(4, 9));

    expect((await confirmEntry(organizer, event.id, entryId)).status(), "no code").toBe(400);
    const code = await readOtp(phone, "event-entry");
    const wrong = code === "000000" ? "111111" : "000000";
    expect((await confirmEntry(organizer, event.id, entryId, wrong)).status(), "wrong code").toBe(400);
    expect((await confirmEntry(organizer, event.id, entryId, code)).status(), "right code").toBe(201);
    // The entry is used up, so the same code cannot park a second car.
    expect((await confirmEntry(organizer, event.id, entryId, code)).status(), "replayed").toBe(410);

    // Nothing was parked by the failed attempts.
    const parking = await (await organizer.api.get(`/api/admin/events/${event.id}/parking`, { headers: bearer(organizer.token) })).json();
    expect(parking.data.areas[0].slots.filter((slot: { occupant: unknown }) => slot.occupant)).toHaveLength(1);
  });

  test("a pre-registered VIP is recognised and admitted with one tap, no code", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    await registerEventVehicle(organizer, event.id, uniqueCode(), "LEA-4729");

    const requested = await requestEntry(organizer, event.id, { plateNumber: "lea 4729" });
    expect(requested.status(), await requested.text()).toBe(200);
    const body = (await requested.json()).data;
    expect(body).toMatchObject({ status: "recognised", via: "vip" });

    const confirmed = await confirmEntry(organizer, event.id, body.entryId);
    expect(confirmed.status(), await confirmed.text()).toBe(201);
    const { vehicle } = (await confirmed.json()).data;
    expect(vehicle).toMatchObject({ entryStatus: "ENTERED", source: "VIP_PRE_REGISTERED" });
    expect(vehicle.slot.label).toBe("A-1-01");
  });

  test("cars arriving at the same moment never share a space", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [6] });
    const pending = await Promise.all(
      ["LEA-1001", "LEA-1002", "LEA-1003", "LEA-1004", "LEA-1005", "LEA-1006"].map(async (plateNumber) => {
        const eventPhone = newDriverPhone();
        const requested = await requestEntry(organizer, event.id, { plateNumber, eventPhone });
        return { eventPhone, entryId: (await requested.json()).data.entryId as string };
      }),
    );
    const confirmed = await Promise.all(
      pending.map(async ({ eventPhone, entryId }) => confirmEntry(organizer, event.id, entryId, await readOtp(eventPhone, "event-entry"))),
    );
    for (const response of confirmed) expect(response.status(), await response.text()).toBe(201);
    const labels = await Promise.all(confirmed.map(async (response) => (await response.json()).data.vehicle.slot.label as string));
    expect(new Set(labels).size).toBe(6);
  });

  test("an organizer can override a missing code, with a reason on record; staff cannot", async ({ playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [2] });
    const base = `/api/admin/events/${event.id}`;

    const noReason = await organizer.api.post(`${base}/gate/entry/override`, { headers: bearer(organizer.token), data: { plateNumber: "LEA-4729" } });
    expect(noReason.status()).toBe(400);
    const overridden = await organizer.api.post(`${base}/gate/entry/override`, {
      headers: bearer(organizer.token),
      data: { plateNumber: "LEA-4729", reason: "SMS gateway is down" },
    });
    expect(overridden.status(), await overridden.text()).toBe(201);
    expect((await overridden.json()).data.vehicle).toMatchObject({ overrideReason: "SMS gateway is down", contactVerifiedAt: null });

    const staffLogin = buildTestUser({ displayName: "Gate Keeper" });
    await organizer.api.post(`${base}/staff`, {
      headers: bearer(organizer.token),
      data: { name: staffLogin.displayName, phoneNumber: staffLogin.phoneNumber, role: "GATEKEEPER", password: staffLogin.password },
    });
    const staffApi = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    const headers = bearer(await signIn(staffApi, staffLogin));
    const forbidden = await staffApi.post(`${base}/gate/entry/override`, { headers, data: { plateNumber: "LEB-1", reason: "just because" } });
    expect(forbidden.status()).toBe(403);
    await staffApi.dispose();
  });

  test("a driver who agrees is remembered next time, and can ask to be forgotten", async ({ request }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    const plateNumber = `LEA-${String(Date.now()).slice(-4)}`;
    const phone = newDriverPhone();

    const requested = await requestEntry(organizer, event.id, { plateNumber, eventPhone: phone, rememberDriver: true });
    expect(requested.status(), await requested.text()).toBe(200);
    const { entryId } = (await requested.json()).data;
    const consent = await waitForSms(phone, /remember your number and plate for 12 months/);
    expect(consent).toBeTruthy();
    const visit = (await (await confirmEntry(organizer, event.id, entryId, await readOtp(phone, "event-entry"))).json()).data.vehicle;
    const [, forgetToken] = await waitForSms(phone, /Forget me: \S+\/forget\/([a-f0-9]+)/);
    expect((await exitCar(organizer, event.id, visit.id)).status()).toBe(200);

    // Back at another gate: recognised, no code, number masked.
    const again = await requestEntry(organizer, event.id, { plateNumber });
    const recognised = (await again.json()).data;
    expect(recognised).toMatchObject({ status: "recognised", via: "known_driver" });
    expect(recognised.maskedPhone).toContain("xx xxx");

    // "Forget me" deletes the record; the next entry needs a code again.
    expect((await request.post(`${E2E_URLS.backend}/api/public/drivers/forget/${forgetToken}`)).status()).toBe(200);
    // (A different number: the same phone may only be texted a code once a minute.)
    const afterForget = await requestEntry(organizer, event.id, { plateNumber, eventPhone: newDriverPhone() });
    expect((await afterForget.json()).data.status).toBe("code_sent");
  });

  test("users outside the organization cannot see or operate the event", async () => {
    const event = await createEvent(organizer);
    await registerEventVehicle(organizer, event.id, uniqueCode());
    const headers = bearer(outsider.token);
    const base = `/api/admin/events/${event.id}`;

    // Regression: every one of these used to succeed for any signed-in user.
    expect((await outsider.api.get(`${base}/dashboard`, { headers })).status()).toBe(403);
    expect((await outsider.api.get(`${base}/incidents`, { headers })).status()).toBe(403);
    expect((await outsider.api.get(`${base}/vehicles`, { headers })).status()).toBe(403);
    expect((await outsider.api.get(`${base}/staff`, { headers })).status()).toBe(403);
    expect(
      (await outsider.api.post(`${base}/staff`, {
        headers,
        data: { name: "Fake Staff", phoneNumber: buildTestUser().phoneNumber, role: "GATEKEEPER", password: "secret123" },
      })).status(),
    ).toBe(403);
    expect(
      (await outsider.api.post(`${base}/gate/entry`, { headers, data: { plateNumber: "LEA-4729", eventPhone: buildTestUser().phoneNumber } })).status(),
    ).toBe(403);
    expect((await outsider.api.get(`${base}/parking`, { headers })).status()).toBe(403);

    const outsiderEvents = await (await outsider.api.get("/api/admin/events", { headers })).json();
    expect(outsiderEvents.data.events.map((e: { id: string }) => e.id)).not.toContain(event.id);
  });

  test("a gatekeeper can run the gate but not manage staff or read incidents", async ({ playwright }) => {
    const event = await createEvent(organizer);
    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code);

    const staffLogin = buildTestUser({ displayName: "Gate Keeper" });
    const created = await organizer.api.post(`/api/admin/events/${event.id}/staff`, {
      headers: bearer(organizer.token),
      data: { name: staffLogin.displayName, phoneNumber: staffLogin.phoneNumber, role: "GATEKEEPER", password: staffLogin.password },
    });
    expect(created.status(), await created.text()).toBe(201);

    const staffApi = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    const staffToken = await signIn(staffApi, staffLogin);
    const headers = bearer(staffToken);
    const base = `/api/admin/events/${event.id}`;

    const staffEvents = await (await staffApi.get("/api/admin/events", { headers })).json();
    expect(staffEvents.data.events.map((e: { id: string }) => e.id)).toContain(event.id);

    // The VIP registered above has a number on file, so the gate recognises the car and needs no code.
    const entry = await staffApi.post(`${base}/gate/entry`, { headers, data: { plateNumber: "4729" } });
    expect(entry.status(), await entry.text()).toBe(200);
    const { entryId } = (await entry.json()).data;
    expect((await staffApi.post(`${base}/gate/entry/${entryId}/confirm`, { headers, data: {} })).status()).toBe(201);
    expect((await staffApi.get(`${base}/staff`, { headers })).status()).toBe(403);
    expect((await staffApi.get(`${base}/incidents`, { headers })).status()).toBe(403);

    await staffApi.dispose();
  });

  test("staff accounts need a valid phone and a real password", async () => {
    const event = await createEvent(organizer);
    const base = `/api/admin/events/${event.id}/staff`;
    const headers = bearer(organizer.token);

    const noPassword = await organizer.api.post(base, {
      headers,
      data: { name: "No Password", phoneNumber: buildTestUser().phoneNumber, role: "GATEKEEPER" },
    });
    expect(noPassword.status()).toBe(400);

    const badPhone = await organizer.api.post(base, {
      headers,
      data: { name: "Bad Phone", phoneNumber: "+1234567890", role: "GATEKEEPER", password: "secret123" },
    });
    expect(badPhone.status()).toBe(400);
  });

  test("a staff account is never created for a phone number that is already registered", async () => {
    const event = await createEvent(organizer);
    const base = `/api/admin/events/${event.id}/staff`;
    const headers = bearer(organizer.token);
    const staffLogin = buildTestUser({ displayName: "Gate Keeper" });
    const staffData = { name: staffLogin.displayName, phoneNumber: staffLogin.phoneNumber, role: "GATEKEEPER", password: staffLogin.password };

    expect((await organizer.api.post(base, { headers, data: staffData })).status()).toBe(201);
    const duplicate = await organizer.api.post(base, { headers, data: staffData });
    expect(duplicate.status()).toBe(409);
    expect((await duplicate.json()).message).toContain("already exists");
  });

  test("rejects events that end before they start", async () => {
    const startsAt = new Date(Date.now() + 24 * HOUR);
    const response = await organizer.api.post("/api/admin/events", {
      headers: bearer(organizer.token),
      data: {
        name: "Backwards Event",
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() - HOUR).toISOString(),
        areas: [{ name: "Main lot", rowSlotCounts: [5], posX: 0, posY: 0 }],
        paymentMethod: "COD",
      },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("Event must end after it starts");
  });


  test("platform admin sees every event and approves cash payments", async ({ playwright }) => {
    const event = await createEvent(organizer);

    const adminApi = await playwright.request.newContext({ baseURL: E2E_URLS.backend });
    const login = await adminApi.post("/api/admin-auth/login", { data: e2eAdminCredentials() });
    const adminToken: string = (await login.json()).data.token;

    const all = await adminApi.get("/api/admin/events/core/all", { headers: bearer(adminToken) });
    expect(all.status()).toBe(200);
    expect((await all.json()).data.events.map((e: { id: string }) => e.id)).toContain(event.id);

    const approve = await adminApi.patch(`/api/admin/events/core/approve/${event.id}`, { headers: bearer(adminToken) });
    expect(approve.status(), await approve.text()).toBe(200);
    expect((await approve.json()).data.event).toMatchObject({ paymentStatus: "PAID", status: "UPCOMING" });

    // Driver tokens are not admin tokens.
    const asUser = await organizer.api.get("/api/admin/events/core/all", { headers: bearer(organizer.token) });
    expect(asUser.status()).toBe(401);

    await adminApi.dispose();
  });
});

test.describe("Parking layout editing", () => {
  test("before payment the organiser can redraw freely and the price follows", async ({ playwright }) => {
    test.skip(!stripeTestKey(), "No Stripe test key (sk_test_...) in be/.env");
    const organizer = await createActor(playwright, { displayName: "Redraw Organizer" });
    const event = await createEvent(organizer, { paymentMethod: "STRIPE", rowSlotCounts: [5] });
    const url = `/api/admin/events/${event.id}/parking`;
    const [main] = (await (await organizer.api.get(url, { headers: bearer(organizer.token) })).json()).data.areas;

    const redrawn = await organizer.api.put(url, {
      headers: bearer(organizer.token),
      data: { areas: [{ name: "Gate lot", rowSlotCounts: [3, 3], posX: 0, posY: 0 }, { id: main.id, name: "Back lot", rowSlotCounts: [5], posX: 0, posY: 120 }] },
    });
    expect(redrawn.status(), await redrawn.text()).toBe(200);
    const { areas, layoutLocked } = (await redrawn.json()).data;
    expect(layoutLocked).toBe(false);
    // Areas are lettered by their order, so the new first area is A and the old one became B.
    expect(areas.map((area: { name: string }) => area.name)).toEqual(["Gate lot", "Back lot"]);
    expect(areas[0].slots[0].label).toBe("A-1-01");
    expect(areas[1].slots[0].label).toBe("B-1-01");

    const dashboard = (await (await organizer.api.get(`/api/admin/events/${event.id}/dashboard`, { headers: bearer(organizer.token) })).json()).data;
    // 11 spaces: Rs 500 base + Rs 50/h * 4h + Rs 5 * 11
    expect(dashboard.event).toMatchObject({ capacity: 11, price: 755 });
    expect(dashboard.stats.capacity).toBe(11);
    await organizer.api.dispose();
  });

  let organizer: Actor;
  const layoutUrl = (eventId: string) => `/api/admin/events/${eventId}/parking`;
  const save = (eventId: string, areas: unknown[]) => organizer.api.put(layoutUrl(eventId), { headers: bearer(organizer.token), data: { areas } });
  const read = async (eventId: string) => (await (await organizer.api.get(layoutUrl(eventId), { headers: bearer(organizer.token) })).json()).data;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Layout Organizer" });
  });
  test.afterEach(async () => {
    await organizer.api.dispose();
  });

  test("after payment an area can be renamed, moved and shrunk, but never grown or removed", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [4, 3] }); // cash: waiting for approval, so the price is locked
    const { areas, layoutLocked } = await read(event.id);
    expect(layoutLocked).toBe(true);
    const [main] = areas;

    const renamed = await save(event.id, [{ id: main.id, name: "North lot", rowSlotCounts: [4, 3], posX: 120, posY: 40 }]);
    expect(renamed.status(), await renamed.text()).toBe(200);
    expect((await renamed.json()).data.areas[0]).toMatchObject({ name: "North lot", posX: 120, posY: 40 });

    expect((await save(event.id, [{ id: main.id, name: "North lot", rowSlotCounts: [5, 3], posX: 0, posY: 0 }])).status(), "grow a row").toBe(409);
    expect((await save(event.id, [{ id: main.id, name: "North lot", rowSlotCounts: [4, 3, 1], posX: 0, posY: 0 }])).status(), "add a row").toBe(409);
    expect((await save(event.id, [{ id: main.id, name: "North lot", rowSlotCounts: [4, 3], posX: 0, posY: 0 }, { name: "Extra", rowSlotCounts: [2] }])).status(), "add an area").toBe(409);

    const shrunk = await save(event.id, [{ id: main.id, name: "North lot", rowSlotCounts: [4, 1], posX: 0, posY: 0 }]);
    expect(shrunk.status(), await shrunk.text()).toBe(200);
    const after = await read(event.id);
    expect(after.areas[0].slots.map((slot: { label: string }) => slot.label)).toEqual(["A-1-01", "A-1-02", "A-1-03", "A-1-04", "A-2-01"]);
  });

  test("a space with a car in it cannot be removed", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [2] });
    await admitCar(organizer, event.id, "LEA-4729"); // A-1-01
    const second = await admitCar(organizer, event.id, "LEB-1234"); // A-1-02
    const [main] = (await read(event.id)).areas;
    const shrinkToOne = () => save(event.id, [{ id: main.id, name: main.name, rowSlotCounts: [1], posX: 0, posY: 0 }]);

    const blocked = await shrinkToOne();
    expect(blocked.status()).toBe(409);
    expect((await blocked.json()).error).toContain("A-1-02");

    expect((await exitCar(organizer, event.id, second.id)).status()).toBe(200);
    expect((await shrinkToOne()).status()).toBe(200);
    const full = await requestEntry(organizer, event.id, { plateNumber: "ICT-4417", eventPhone: newDriverPhone() });
    expect(full.status(), "the lot has one space and it is taken").toBe(409);
  });

  test("a stranger to the event cannot redraw it, and bad layouts are refused", async ({ playwright }) => {
    const event = await createEvent(organizer, { rowSlotCounts: [2] });
    const [main] = (await read(event.id)).areas;
    const outsider = await createActor(playwright);
    const forbidden = await outsider.api.put(layoutUrl(event.id), { headers: bearer(outsider.token), data: { areas: [{ id: main.id, name: "Mine", rowSlotCounts: [1] }] } });
    expect(forbidden.status()).toBe(403);
    await outsider.api.dispose();

    expect((await save(event.id, [])).status()).toBe(400);
    expect((await save(event.id, [{ id: main.id, name: "A", rowSlotCounts: [0] }])).status()).toBe(400);
    expect((await save(event.id, [{ id: "not-mine", name: "A", rowSlotCounts: [1] }])).status()).toBe(400);
  });
});

test.describe("Event lifecycle", () => {
  test("an approved event goes live at its start time and closes at its end", async ({ playwright, request }) => {
    test.setTimeout(60_000);
    const organizer = await createActor(playwright, { displayName: "Lifecycle Organizer" });
    const startsAt = new Date(Date.now() + 5_000);
    const endsAt = new Date(startsAt.getTime() + 6_000);
    const event = await createEvent(organizer, { startsAt, endsAt });
    expect(event.status).toBe("DRAFT");

    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code);
    expect((await approveAsAdmin(playwright, event.id)).status).toBe("UPCOMING");

    // Before the start time the event takes no reports.
    expect((await reportIncident(request, event.publicToken, code)).status()).toBe(404);

    // The background sync flips the stored status once the start time passes...
    await expect.poll(() => eventStatus(organizer, event.id), { timeout: 15_000 }).toBe("ACTIVE");

    // ...and attendees can now report incidents.
    const report = await reportIncident(request, event.publicToken, code);
    expect(report.status(), await report.text()).toBe(201);
    expect((await report.json()).data.reporterToken).toBeTruthy();

    const incidents = await organizer.api.get(`/api/admin/events/${event.id}/incidents`, { headers: bearer(organizer.token) });
    expect((await incidents.json()).data.incidents).toHaveLength(1);

    // After the end time it closes again.
    await expect.poll(() => eventStatus(organizer, event.id), { timeout: 15_000 }).toBe("ENDED");
    expect((await reportIncident(request, event.publicToken, code)).status()).toBe(404);

    await organizer.api.dispose();
  });

  test("an unpaid event never goes live, even after its start time", async ({ playwright, request }) => {
    const organizer = await createActor(playwright);
    const event = await createEvent(organizer, { startsAt: new Date(Date.now() + 1_000), endsAt: new Date(Date.now() + HOUR) });
    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code);

    // Wait out the start time plus a couple of sync ticks.
    await new Promise((resolve) => setTimeout(resolve, 3_000));

    expect(await eventStatus(organizer, event.id)).toBe("DRAFT");
    expect((await reportIncident(request, event.publicToken, code)).status()).toBe(404);
    await organizer.api.dispose();
  });

  test("a stranger reports a walk-in car by its plate or its parking space, and only while it is inside", async ({ playwright, request }) => {
    const organizer = await createActor(playwright);
    const event = await createEvent(organizer, { startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + HOUR), rowSlotCounts: [3] });
    await approveAsAdmin(playwright, event.id);
    const driverPhone = newDriverPhone();
    const parked = await admitCar(organizer, event.id, "LEA-4729", driverPhone);
    const other = await admitCar(organizer, event.id, "LEB-1234");

    // By plate, in any spelling.
    const byPlate = await reportIncident(request, event.publicToken, "lea 4729");
    expect(byPlate.status(), await byPlate.text()).toBe(201);
    // By the space number painted on the ground, however it is typed.
    const bySlot = await reportIncident(request, event.publicToken, "a-1-02");
    expect(bySlot.status(), await bySlot.text()).toBe(201);
    expect(other.slot?.label).toBe("A-1-02");

    // The driver's verified number is the one that gets the alert, with the space in the text.
    const alert = await waitForSms(driverPhone, /Issue reported with your vehicle \(LEA-4729, parked at A-1-01\)/);
    expect(alert).toBeTruthy();

    // A car that has left, or one that never came, cannot be reported.
    expect((await exitCar(organizer, event.id, parked.id)).status()).toBe(200);
    expect((await reportIncident(request, event.publicToken, "LEA-4729")).status()).toBe(404);
    expect((await reportIncident(request, event.publicToken, "A-1-03")).status()).toBe(404);
    expect((await reportIncident(request, event.publicToken, "")).status()).toBe(400);

    await organizer.api.dispose();
  });

  test("the organizer resolves a reported incident, and outsiders cannot", async ({ playwright, request }) => {
    const organizer = await createActor(playwright);
    const outsider = await createActor(playwright);
    const event = await createEvent(organizer, { startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + HOUR) });
    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code);
    await approveAsAdmin(playwright, event.id);

    const report = await reportIncident(request, event.publicToken, code);
    expect(report.status(), await report.text()).toBe(201);
    const incidentId: string = (await report.json()).data.incident.id;
    const resolveUrl = `/api/admin/events/${event.id}/incidents/${incidentId}/resolve`;

    const forbidden = await outsider.api.patch(resolveUrl, { headers: bearer(outsider.token), data: {} });
    expect(forbidden.status()).toBe(403);

    const resolved = await organizer.api.patch(resolveUrl, {
      headers: bearer(organizer.token),
      data: { managementNotes: "Driver moved the car." },
    });
    expect(resolved.status(), await resolved.text()).toBe(200);
    expect((await resolved.json()).data.incident).toMatchObject({ status: "RESOLVED", managementNotes: "Driver moved the car." });

    const again = await organizer.api.patch(resolveUrl, { headers: bearer(organizer.token), data: {} });
    expect(again.status()).toBe(409);

    const dashboard = await (await organizer.api.get(`/api/admin/events/${event.id}/dashboard`, { headers: bearer(organizer.token) })).json();
    expect(dashboard.data.stats).toMatchObject({ totalIncidents: 1, resolvedIncidents: 1 });
    expect(dashboard.data.recentIncidents[0]).toMatchObject({ id: incidentId, status: "RESOLVED" });

    await organizer.api.dispose();
    await outsider.api.dispose();
  });

  test("approving an event that already started makes it live immediately", async ({ playwright, request }) => {
    const organizer = await createActor(playwright);
    const event = await createEvent(organizer, { startsAt: new Date(Date.now() - HOUR), endsAt: new Date(Date.now() + HOUR) });
    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code);

    expect((await approveAsAdmin(playwright, event.id)).status).toBe("ACTIVE");
    expect((await reportIncident(request, event.publicToken, code)).status()).toBe(201);
    await organizer.api.dispose();
  });
});

test.describe("Gate plate recognition", () => {
  test("rejects a scan without an image", async ({ playwright }) => {
    const organizer = await createActor(playwright);
    const event = await createEvent(organizer);
    const response = await organizer.api.post(`/api/admin/events/${event.id}/gate/scan-plate`, {
      headers: bearer(organizer.token),
    });
    expect(response.status()).toBe(400);
    await organizer.api.dispose();
  });

  test("reads a number plate through the OCR service and finds the vehicle", async ({ playwright, browser }) => {
    test.skip(!process.env.E2E_OCR_ENABLED, "OCR service not started (run: npm run test:e2e -- --with-ocr)");
    test.setTimeout(180_000); // the first OCR call loads the PaddleOCR models

    const organizer = await createActor(playwright);
    const event = await createEvent(organizer);
    const code = uniqueCode();
    // Registered the way people write plates; the OCR service reads only the digits.
    await registerEventVehicle(organizer, event.id, code, "LEA-4729");

    const { data } = await scanPlate(organizer, event.id, await renderPlate(browser, "LEA 4729"));
    expect(data.ocr).toMatchObject({ success: true, text: "4729" });
    expect(data.vehicle).toMatchObject({ vehicleCode: code, plateNumber: "LEA-4729" });

    await organizer.api.dispose();
  });

  test("tells apart cars with the same digits by the plate's letters, and never guesses", async ({ playwright, browser }) => {
    test.skip(!process.env.E2E_OCR_ENABLED, "OCR service not started (run: npm run test:e2e -- --with-ocr)");
    test.setTimeout(180_000);

    const organizer = await createActor(playwright);
    const event = await createEvent(organizer);
    const lahoreCode = uniqueCode();
    await registerEventVehicle(organizer, event.id, lahoreCode, "LEA-4729");
    await registerEventVehicle(organizer, event.id, `${uniqueCode()}B`, "LEB-4729");

    const readable = await scanPlate(organizer, event.id, await renderPlate(browser, "LEA 4729"));
    expect(readable.data.ocr).toMatchObject({ success: true, plate: "LEA 4729" });
    expect(readable.data).toMatchObject({ vehicle: { vehicleCode: lahoreCode }, matchCount: 1 });

    // Only the number is legible: both cars fit, so the gatekeeper is asked for the code.
    const numberOnly = await scanPlate(organizer, event.id, await renderPlate(browser, "4729"));
    expect(numberOnly.data).toMatchObject({ vehicle: null, matchCount: 2 });

    await organizer.api.dispose();
  });

  test("picks the registered car out of a street scene with signs and other plates", async ({ playwright, browser }) => {
    test.skip(!process.env.E2E_OCR_ENABLED, "OCR service not started (run: npm run test:e2e -- --with-ocr)");
    test.setTimeout(180_000);

    const organizer = await createActor(playwright);
    const event = await createEvent(organizer);
    const code = uniqueCode();
    await registerEventVehicle(organizer, event.id, code, "ICT-4417");

    // Regression: every digit in the image used to be joined into one meaningless number.
    const { data } = await scanPlate(organizer, event.id, await renderStreetScene(browser));
    expect(data.ocr.plates.map((plate: { text: string }) => plate.text)).toEqual(
      expect.arrayContaining(["LED 9081", "ICT 4417"]),
    );
    expect(data).toMatchObject({ vehicle: { vehicleCode: code }, matchCount: 1 });

    await organizer.api.dispose();
  });
});

async function scanPlate(organizer: Actor, eventId: string, image: Buffer) {
  const response = await organizer.api.post(`/api/admin/events/${eventId}/gate/scan-plate`, {
    headers: bearer(organizer.token),
    multipart: { image: { name: "plate.png", mimeType: "image/png", buffer: image } },
    timeout: 150_000, // the first OCR call loads the PaddleOCR models
  });
  expect(response.status(), await response.text()).toBe(200);
  return response.json();
}

/** Renders a clean, high-contrast number plate so the OCR test has a deterministic input. */
async function renderPlate(browser: Browser, text: string): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: 860, height: 220 } });
  await page.setContent(`
    <body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;height:220px">
      <div style="border:8px solid #111;border-radius:16px;padding:20px 48px;font:bold 110px Arial,sans-serif;letter-spacing:8px;color:#111;white-space:nowrap">${text}</div>
    </body>`);
  const image = await page.screenshot();
  await page.close();
  return image;
}


/** A street-like frame: a shop sign with a phone number and two cars' plates at different sizes. */
async function renderStreetScene(browser: Browser): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const plate = (text: string, left: number, top: number, size: number) =>
    `<div style="position:absolute;left:${left}px;top:${top}px;background:#fff;border:6px solid #111;border-radius:12px;padding:6px 24px;font:bold ${size}px Arial,sans-serif;letter-spacing:4px;color:#111">${text}</div>`;
  await page.setContent(`
    <body style="margin:0;width:1280px;height:720px;position:relative;background:linear-gradient(#cfd8e0 0 35%,#6b6f73 35%);font-family:Arial,sans-serif">
      <div style="position:absolute;left:60px;top:40px;background:#0B6E3A;color:#fff;padding:12px 28px;font:bold 40px Arial">Rehman Motors 0300-1234567</div>
      ${plate("LED 9081", 140, 430, 64)}
      ${plate("ICT 4417", 760, 380, 88)}
    </body>`);
  const image = await page.screenshot();
  await page.close();
  return image;
}
