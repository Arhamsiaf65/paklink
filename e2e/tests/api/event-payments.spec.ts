import { test, expect } from "@playwright/test";
import { bearer, createActor, registerUser, signIn, type Actor } from "../../support/users";
import { createEvent, createEventWithCheckout, eventStatus } from "../../support/events";
import { checkoutSessionIdFromUrl, paymentIntentIdFromClientSecret, sendStripeWebhook, stripeTestKey } from "../../support/stripe";

const toCents = (amount: number) => Math.round(amount * 100);

async function eventDetails(organizer: Actor, eventId: string) {
  const response = await organizer.api.get(`/api/admin/events/${eventId}/dashboard`, { headers: bearer(organizer.token) });
  return (await response.json()).data.event as { status: string; paymentStatus: string; name: string; description: string | null };
}

test.describe("Stripe webhook security", () => {
  test("rejects deliveries without a valid signature", async ({ request }) => {
    const payload = JSON.stringify({ id: "evt_forged", type: "checkout.session.completed", data: { object: {} } });

    const unsigned = await request.post("/api/webhooks/stripe", {
      headers: { "Content-Type": "application/json" },
      data: payload,
    });
    expect(unsigned.status()).toBe(400);

    const forged = await sendStripeWebhook(request, "checkout.session.completed", {}, { secret: "whsec_not_the_real_secret" });
    expect(forged.status()).toBe(400);
  });

  test("ignores event types it does not handle", async ({ request }) => {
    const response = await sendStripeWebhook(request, "customer.created", { id: "cus_e2e" });
    expect(response.status()).toBe(200);
    expect((await response.json()).outcome).toBe("unhandled event type");
  });
});

test.describe("Card-paid events", () => {
  test.skip(!stripeTestKey(), "No Stripe test key (sk_test_...) in be/.env");

  let organizer: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Card Organizer" });
  });

  test.afterEach(async () => {
    await organizer.api.dispose();
  });

  test("a Stripe webhook marks the event paid and it joins the lifecycle", async ({ request }) => {
    const { event, checkoutUrl } = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });
    expect(event).toMatchObject({ status: "DRAFT", paymentStatus: "PENDING" });
    expect(checkoutUrl).toMatch(/^https:\/\/checkout\.stripe\.com\//);
    const sessionId = checkoutSessionIdFromUrl(checkoutUrl!);

    const completedSession = {
      id: sessionId,
      object: "checkout.session",
      payment_status: "paid",
      amount_total: toCents(event.price),
      metadata: { eventId: event.id },
    };

    const delivered = await sendStripeWebhook(request, "checkout.session.completed", completedSession);
    expect(delivered.status(), await delivered.text()).toBe(200);
    expect((await delivered.json()).outcome).toBe("event marked paid");
    expect(await eventDetails(organizer, event.id)).toMatchObject({ paymentStatus: "PAID", status: "UPCOMING" });

    // Stripe retries deliveries; a replay must be harmless.
    const replay = await sendStripeWebhook(request, "checkout.session.completed", completedSession);
    expect(replay.status()).toBe(200);
    expect(await eventDetails(organizer, event.id)).toMatchObject({ paymentStatus: "PAID", status: "UPCOMING" });
  });

  test("a webhook with the wrong amount is acknowledged but does not pay the event", async ({ request }) => {
    const { event, checkoutUrl } = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });
    const response = await sendStripeWebhook(request, "checkout.session.completed", {
      id: checkoutSessionIdFromUrl(checkoutUrl!),
      object: "checkout.session",
      payment_status: "paid",
      amount_total: 100, // $1 instead of the real price
      metadata: { eventId: event.id },
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).outcome).toBe("rejected");
    expect((await eventDetails(organizer, event.id)).paymentStatus).toBe("PENDING");
  });

  test("returning from Checkout without paying does not confirm the event", async () => {
    const { event, checkoutUrl } = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });
    const sessionId = checkoutSessionIdFromUrl(checkoutUrl!);

    // The session is real but unpaid: the backend asks Stripe and refuses.
    const confirm = await organizer.api.post(`/api/admin/events/${event.id}/payment/confirm`, {
      headers: bearer(organizer.token),
      data: { sessionId },
    });
    expect(confirm.status()).toBe(402);
    expect(await eventStatus(organizer, event.id)).toBe("DRAFT");
  });

  test("a checkout session cannot be used to confirm a different event", async () => {
    const first = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });
    const second = await createEvent(organizer, { paymentMethod: "STRIPE" });

    const confirm = await organizer.api.post(`/api/admin/events/${second.id}/payment/confirm`, {
      headers: bearer(organizer.token),
      data: { sessionId: checkoutSessionIdFromUrl(first.checkoutUrl!) },
    });
    expect(confirm.status()).toBe(400);
    expect((await confirm.json()).error).toBe("This payment does not belong to this event");
  });

  test("outsiders cannot confirm or start payments for someone else's event", async ({ playwright }) => {
    const { event, checkoutUrl } = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });
    const outsider = await createActor(playwright);
    const headers = bearer(outsider.token);

    const confirm = await outsider.api.post(`/api/admin/events/${event.id}/payment/confirm`, {
      headers,
      data: { sessionId: checkoutSessionIdFromUrl(checkoutUrl!) },
    });
    expect(confirm.status()).toBe(403);
    expect((await outsider.api.post(`/api/admin/events/${event.id}/payment/checkout`, { headers })).status()).toBe(403);
    await outsider.api.dispose();
  });

  test("an unpaid event can restart checkout, a paid one cannot", async ({ request }) => {
    const { event } = await createEventWithCheckout(organizer, { paymentMethod: "STRIPE" });

    const restart = await organizer.api.post(`/api/admin/events/${event.id}/payment/checkout`, { headers: bearer(organizer.token) });
    expect(restart.status(), await restart.text()).toBe(200);
    const newCheckoutUrl: string = (await restart.json()).data.checkoutUrl;

    await sendStripeWebhook(request, "checkout.session.completed", {
      id: checkoutSessionIdFromUrl(newCheckoutUrl),
      object: "checkout.session",
      payment_status: "paid",
      amount_total: toCents(event.price),
      metadata: { eventId: event.id },
    });

    const afterPaid = await organizer.api.post(`/api/admin/events/${event.id}/payment/checkout`, { headers: bearer(organizer.token) });
    expect(afterPaid.status()).toBe(400);
    expect((await afterPaid.json()).error).toBe("This event is already paid");
  });

  test("cash events cannot start a card checkout", async () => {
    const event = await createEvent(organizer, { paymentMethod: "COD" });
    const response = await organizer.api.post(`/api/admin/events/${event.id}/payment/checkout`, { headers: bearer(organizer.token) });
    expect(response.status()).toBe(400);
  });
});

test.describe("Sticker orders via webhook", () => {
  test.skip(!stripeTestKey(), "No Stripe test key (sk_test_...) in be/.env");

  test("a payment_intent.succeeded webhook issues the stickers without the browser", async ({ request }) => {
    const token = await signIn(request, await registerUser(request));
    const created = await request.post("/api/orders", {
      headers: bearer(token),
      data: { plan: "PRO", quantity: 2, deliveryAddress: "House 1, Lahore", paymentMethod: "STRIPE" },
    });
    const { order, clientSecret } = await created.json();

    const paymentIntent = {
      id: paymentIntentIdFromClientSecret(clientSecret),
      object: "payment_intent",
      status: "succeeded",
      amount: toCents(order.totalAmount),
      metadata: { orderId: order.id },
    };
    const delivered = await sendStripeWebhook(request, "payment_intent.succeeded", paymentIntent);
    expect((await delivered.json()).outcome).toBe("order fulfilled");

    const stickers = await (await request.get("/api/stickers", { headers: bearer(token) })).json();
    expect(stickers.stickers).toHaveLength(2);

    // A later client confirm (or webhook retry) must not issue a second batch.
    await sendStripeWebhook(request, "payment_intent.succeeded", paymentIntent);
    const confirm = await request.post(`/api/orders/${order.id}/confirm`, { headers: bearer(token) });
    expect((await confirm.json()).message).toBe("Order already paid");
    const after = await (await request.get("/api/stickers", { headers: bearer(token) })).json();
    expect(after.stickers).toHaveLength(2);
  });
});

test.describe("Event settings", () => {
  let organizer: Actor;

  test.beforeEach(async ({ playwright }) => {
    organizer = await createActor(playwright, { displayName: "Settings Organizer" });
  });

  test.afterEach(async () => {
    await organizer.api.dispose();
  });

  test("organizer renames the event and edits its description", async () => {
    const event = await createEvent(organizer);
    const response = await organizer.api.patch(`/api/admin/events/${event.id}`, {
      headers: bearer(organizer.token),
      data: { name: "Renamed Expo", description: "Gate B only" },
    });
    expect(response.status(), await response.text()).toBe(200);
    expect(await eventDetails(organizer, event.id)).toMatchObject({ name: "Renamed Expo", description: "Gate B only" });

    const cleared = await organizer.api.patch(`/api/admin/events/${event.id}`, {
      headers: bearer(organizer.token),
      data: { description: null },
    });
    expect(cleared.status()).toBe(200);
    expect((await eventDetails(organizer, event.id)).description).toBeNull();
  });

  test("only name and description can be changed", async () => {
    const event = await createEvent(organizer);
    const headers = bearer(organizer.token);

    const priced = await organizer.api.patch(`/api/admin/events/${event.id}`, { headers, data: { capacity: 9999 } });
    expect(priced.status()).toBe(400);
    const empty = await organizer.api.patch(`/api/admin/events/${event.id}`, { headers, data: {} });
    expect(empty.status()).toBe(400);
    const tooShort = await organizer.api.patch(`/api/admin/events/${event.id}`, { headers, data: { name: "X" } });
    expect(tooShort.status()).toBe(400);
  });

  test("outsiders cannot edit the event", async ({ playwright }) => {
    const event = await createEvent(organizer);
    const outsider = await createActor(playwright);
    const response = await outsider.api.patch(`/api/admin/events/${event.id}`, {
      headers: bearer(outsider.token),
      data: { name: "Hijacked" },
    });
    expect(response.status()).toBe(403);
    await outsider.api.dispose();
  });

  test("unknown payment methods are rejected instead of silently becoming cash", async () => {
    const response = await organizer.api.post("/api/admin/events", {
      headers: bearer(organizer.token),
      data: {
        name: "Online Expo",
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 90_000_000).toISOString(),
        areas: [{ name: "Main lot", rowSlotCounts: [5], posX: 0, posY: 0 }],
        paymentMethod: "ONLINE",
      },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("paymentMethod must be STRIPE or COD");
  });
});
