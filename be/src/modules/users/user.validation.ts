import { z } from "zod";
import { strongPasswordSchema } from "../../utils/password-policy.js";

const minuteOfDay = z.number().int().min(0).max(1439);

/** `quietHours: null` turns them off; otherwise a start and a different end, as minutes of the day. */
export const quietHoursSchema = z.object({
    quietHours: z
        .object({ start: minuteOfDay, end: minuteOfDay })
        .refine((range) => range.start !== range.end, "Quiet hours must start and end at different times")
        .nullable(),
});

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: strongPasswordSchema,
});
