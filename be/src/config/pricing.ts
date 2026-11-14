import type { StickerPlan } from "../generated/prisma/client.js";

/**
 * Every price in PakLink is in Pakistani rupees and stored as rupees. Stripe takes PKR in
 * its minor unit (paisa), so amounts are converted only at the Stripe boundary.
 */
export const CURRENCY = "pkr";

export const toMinorUnits = (rupees: number) => Math.round(rupees * 100);

/** Per-sticker prices, matching the public pricing page. */
export const STICKER_PRICES: Record<StickerPlan, number> = {
    SIMPLE: 500,
    PRO: 1200,
    PREMIUM: 2500,
};

/** Bundles sell a fixed number of stickers of one plan at their own price. */
export const STICKER_BUNDLES = {
    FAMILY: { plan: "PRO", quantity: 4, price: 4000 },
} as const satisfies Record<string, { plan: StickerPlan; quantity: number; price: number }>;

export type StickerBundle = keyof typeof STICKER_BUNDLES;

/** Event parking: a base fee, plus the event's length and the number of cars it can hold. */
export const EVENT_FEES = {
    base: 14_000,
    perHour: 1_400,
    perVehicle: 140,
} as const;
