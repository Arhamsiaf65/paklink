import { createHmac } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { requireE2eEnv } from "./env";

/**
 * Plays the role of the shopper's browser: confirms a PaymentIntent with Stripe's test card,
 * exactly as Stripe Elements would. Only ever runs against a Stripe *test* key.
 */
export const stripeTestKey = (): string | undefined => {
  const key = process.env.E2E_STRIPE_SECRET_KEY;
  return key?.startsWith("sk_test_") ? key : undefined;
};

export const paymentIntentIdFromClientSecret = (clientSecret: string): string => {
  const [intentId] = clientSecret.split("_secret_");
  if (!intentId?.startsWith("pi_")) {
    throw new Error(`Unexpected client secret format: ${clientSecret.slice(0, 8)}...`);
  }
  return intentId;
};

export async function payWithTestCard(clientSecret: string): Promise<void> {
  const key = stripeTestKey();
  if (!key) {
    throw new Error("A Stripe test key (sk_test_...) is required to pay in E2E tests");
  }

  const intentId = paymentIntentIdFromClientSecret(clientSecret);
  const response = await fetch(`https://api.stripe.com/v1/payment_intents/${intentId}/confirm`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ payment_method: "pm_card_visa" }),
  });

  const body = (await response.json()) as { status?: string; error?: { message: string } };
  if (!response.ok || body.status !== "succeeded") {
    throw new Error(`Stripe test payment failed: ${body.error?.message ?? body.status}`);
  }
}

/** Stripe's signature scheme: `t=<unix>,v1=<hex HMAC-SHA256 of "<t>.<payload>">`. */
export function signStripePayload(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

/** Delivers a Stripe-shaped event to the backend webhook, signed with the run's webhook secret. */
export async function sendStripeWebhook(
  request: APIRequestContext,
  type: string,
  object: Record<string, unknown>,
  { secret = requireE2eEnv("E2E_STRIPE_WEBHOOK_SECRET") }: { secret?: string } = {},
) {
  const payload = JSON.stringify({
    id: `evt_e2e_${Date.now()}${Math.floor(Math.random() * 1000)}`,
    object: "event",
    type,
    data: { object },
  });
  return request.post("/api/webhooks/stripe", {
    headers: { "Content-Type": "application/json", "Stripe-Signature": signStripePayload(payload, secret) },
    data: payload,
  });
}

/** The Checkout Session id is embedded in the hosted checkout URL (…/pay/cs_test_…#…). */
export function checkoutSessionIdFromUrl(checkoutUrl: string): string {
  const match = checkoutUrl.match(/cs_(?:test|live)_[A-Za-z0-9]+/);
  if (!match) {
    throw new Error(`No Checkout Session id in ${checkoutUrl}`);
  }
  return match[0];
}
