import { test, expect } from "@playwright/test";
import { bearer, createActor, type Actor } from "../../support/users";
import { waitForSms } from "../../support/otp";
import { admitCar, createEvent, exitCar, newDriverPhone } from "../../support/events";

test.describe("Entry and exit notices", () => {
  let organizer: Actor;
  let owner: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Event Organizer" });
    owner = await createActor(playwright, { displayName: "Car Owner" });
  });

  test.afterEach(async () => {
    await organizer.api.dispose();
    await owner.api.dispose();
  });

  test("the driver is texted when the car enters and when it leaves", async () => {
    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    const driverPhone = newDriverPhone();

    const visit = await admitCar(organizer, event.id, "LEA-6102", driverPhone);
    await waitForSms(driverPhone, /LEA-6102 entered .* at .*parked at A-1-01/);

    expect((await exitCar(organizer, event.id, visit.id)).status()).toBe(200);
    await waitForSms(driverPhone, /LEA-6102 left .* at /);
  });

  test("a PakLink owner is told when security admits their car on someone else's number, and when it leaves", async () => {
    const plate = `LEB-${Math.floor(1000 + Math.random() * 8999)}`;
    const asset = await owner.api.post("/api/assets/vehicle", { headers: bearer(owner.token), data: { name: "Family Car", registrationNumber: plate } });
    expect(asset.status(), await asset.text()).toBe(201);

    const event = await createEvent(organizer, { rowSlotCounts: [3] });
    const driverPhone = newDriverPhone();
    const admitted = await organizer.api.post(`/api/admin/events/${event.id}/gate/entry/override`, {
      headers: bearer(organizer.token),
      data: { plateNumber: plate, eventPhone: driverPhone, reason: "SMS gateway down" },
    });
    expect(admitted.status(), await admitted.text()).toBe(201);
    const visit = (await admitted.json()).data.vehicle;

    await waitForSms(driverPhone, new RegExp(`${plate} entered .* at .*parked at A-1-01`));
    await waitForSms(owner.user.phoneNumber, new RegExp(`your car ${plate} entered .* at .*parked at A-1-01`));

    expect((await exitCar(organizer, event.id, visit.id)).status()).toBe(200);
    await waitForSms(driverPhone, new RegExp(`${plate} left .* at `));
    await waitForSms(owner.user.phoneNumber, new RegExp(`your car ${plate} left .*If you did not expect this`));
  });
});
