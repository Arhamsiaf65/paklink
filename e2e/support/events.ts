import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { bearer, type Actor } from "./users";
import { asPlatformAdmin } from "./admin";
import { readOtp } from "./otp";
import { buildTestUser } from "./users";

export const HOUR = 60 * 60 * 1000;

export interface CreatedEvent {
  id: string;
  publicToken: string;
  status: string;
  paymentStatus: string;
  price: number;
}

export interface EventOptions {
  startsAt?: Date;
  endsAt?: Date;
  paymentMethod?: "COD" | "STRIPE";
  /** Cars per row of the single parking area; defaults to 10 rows of 10. */
  rowSlotCounts?: number[];
}

export async function createEvent(organizer: Actor, options: EventOptions = {}): Promise<CreatedEvent> {
  return (await createEventWithCheckout(organizer, options)).event;
}

/** Creates an event and also returns the Stripe Checkout URL that card events get. */
export async function createEventWithCheckout(
  organizer: Actor,
  {
    startsAt = new Date(Date.now() + 24 * HOUR),
    endsAt = new Date(startsAt.getTime() + 4 * HOUR),
    paymentMethod = "COD",
    rowSlotCounts = Array<number>(10).fill(10),
  }: EventOptions = {},
): Promise<{ event: CreatedEvent; checkoutUrl: string | null }> {
  const response = await organizer.api.post("/api/admin/events", {
    headers: bearer(organizer.token),
    data: {
      name: `E2E Expo ${Date.now()}`,
      description: "Created by the E2E suite",
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      areas: [{ name: "Main lot", rowSlotCounts, posX: 0, posY: 0 }],
      paymentMethod,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  const { data } = await response.json();
  return { event: data.event as CreatedEvent, checkoutUrl: data.checkoutUrl as string | null };
}

export async function approveAsAdmin(playwright: PlaywrightWorkerArgs["playwright"], eventId: string): Promise<CreatedEvent> {
  return asPlatformAdmin(playwright, async (adminApi, headers) => {
    const approve = await adminApi.patch(`/api/admin/events/core/approve/${eventId}`, { headers });
    expect(approve.status(), await approve.text()).toBe(200);
    return (await approve.json()).data.event as CreatedEvent;
  });
}

export async function eventStatus(organizer: Actor, eventId: string): Promise<string> {
  const response = await organizer.api.get(`/api/admin/events/${eventId}/dashboard`, { headers: bearer(organizer.token) });
  return (await response.json()).data.event.status as string;
}

export const reportIncident = (request: APIRequestContext, publicToken: string, vehicle: string) =>
  request.post(`/api/public/events/${publicToken}/incidents`, {
    data: { vehicle, description: "Your car is blocking the exit" },
  });

export async function registerEventVehicle(actor: Actor, eventId: string, vehicleCode: string, plateNumber = "4729") {
  const response = await actor.api.post(`/api/admin/events/${eventId}/vehicles`, {
    headers: bearer(actor.token),
    data: { vehicleCode, plateNumber, eventPhone: "+923001112233" },
  });
  expect(response.status(), await response.text()).toBe(201);
}

export const uniqueCode = () => `V-${Date.now().toString(36).toUpperCase()}`;

export interface Visit {
  id: string;
  plateNumber: string;
  entryStatus: "EXPECTED" | "ENTERED" | "EXITED";
  slot: { label: string } | null;
}

/** A fresh Pakistani mobile number, so each car in a test has its own driver. */
export const newDriverPhone = () => buildTestUser().phoneNumber;

/** Security types the plate and the driver's number; the code is texted to the driver. */
export const requestEntry = (actor: Actor, eventId: string, data: { plateNumber: string; eventPhone?: string; rememberDriver?: boolean }) =>
  actor.api.post(`/api/admin/events/${eventId}/gate/entry`, { headers: bearer(actor.token), data });

export const confirmEntry = (actor: Actor, eventId: string, entryId: string, code?: string) =>
  actor.api.post(`/api/admin/events/${eventId}/gate/entry/${entryId}/confirm`, { headers: bearer(actor.token), data: code ? { code } : {} });

/** The whole walk-in flow: request, read the code off the driver's phone, confirm. Returns the parked visit. */
export async function admitCar(actor: Actor, eventId: string, plateNumber: string, eventPhone = newDriverPhone()): Promise<Visit> {
  const requested = await requestEntry(actor, eventId, { plateNumber, eventPhone });
  expect(requested.status(), await requested.text()).toBe(200);
  const { entryId } = (await requested.json()).data;
  const confirmed = await confirmEntry(actor, eventId, entryId, await readOtp(eventPhone, "event-entry"));
  expect(confirmed.status(), await confirmed.text()).toBe(201);
  return (await confirmed.json()).data.vehicle;
}

export const exitCar = (actor: Actor, eventId: string, visitId: string) =>
  actor.api.post(`/api/admin/events/${eventId}/gate/exit`, { headers: bearer(actor.token), data: { visitId } });
