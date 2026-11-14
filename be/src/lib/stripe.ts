import Stripe from 'stripe';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

if (!STRIPE_SECRET_KEY) {
    console.warn("Missing STRIPE_SECRET_KEY in environment variables; card payments are disabled.");
}

/** Card payments are only offered when a real Stripe key is configured. */
export const isStripeConfigured = () => Boolean(STRIPE_SECRET_KEY);

export const stripe = new Stripe(STRIPE_SECRET_KEY || 'sk_test_unconfigured', {
    apiVersion: '2025-01-27.acacia' as any, // using standard recent version
});
