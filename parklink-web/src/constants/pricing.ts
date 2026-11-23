/**
 * Sticker plans as sold on the website. Prices must match be/src/config/pricing.ts, which is
 * what checkout actually charges.
 */
export interface StickerPlanOffer {
  /** Value the checkout page and backend expect, e.g. "SIMPLE". */
  id: "SIMPLE" | "PRO" | "PREMIUM";
  name: string;
  price: number;
  summary: string;
  features: string[];
  highlighted?: boolean;
}

export const STICKER_PLANS: StickerPlanOffer[] = [
  {
    id: "SIMPLE",
    name: "Simple",
    price: 500,
    summary: "Essential protection with messaging and basic emergency contacts.",
    features: ["Direct messaging via QR scan", "Up to 2 emergency contacts", "No voice calls (messages only)"],
  },
  {
    id: "PRO",
    name: "Pro",
    price: 1200,
    summary: "Enhanced privacy with in-app calling.",
    features: ["Direct messaging via QR scan", "Unlimited emergency contacts", "In-app voice calls (VoIP)"],
    highlighted: true,
  },
  {
    id: "PREMIUM",
    name: "Premium",
    price: 2500,
    summary: "Every contact option, including direct SIM calling.",
    features: ["Direct messaging via QR scan", "Unlimited emergency contacts", "In-app voice calls (VoIP)", "Direct SIM calling (coming soon)"],
  },
];

export const FAMILY_BUNDLE = {
  id: "FAMILY",
  name: "Family pack",
  stickers: 4,
  plan: "Pro",
  price: 4000,
  regularPrice: 4 * 1200,
} as const;

/** Event parking fees in rupees; must match EVENT_FEES in be/src/config/pricing.ts. */
export const EVENT_FEES = {
  base: 500,
  perHour: 50,
  perVehicle: 5,
} as const;
