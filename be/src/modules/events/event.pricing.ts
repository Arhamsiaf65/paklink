import { EVENT_FEES } from '../../config/pricing.js';

/** Price in whole rupees (see config/pricing.ts): base fee, plus the event's length, plus the number of parking spaces. */
export const calculateEventPrice = (startsAt: Date, endsAt: Date, capacity: number): number => {
    const durationHours = (endsAt.getTime() - startsAt.getTime()) / 36e5;
    return Math.round(EVENT_FEES.base + EVENT_FEES.perHour * durationHours + EVENT_FEES.perVehicle * capacity);
};
