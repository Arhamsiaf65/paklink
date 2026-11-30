import { z } from "zod";
import { pakistaniMobileSchema } from "../../utils/phone.js";
import { strongPasswordSchema } from "../../utils/password-policy.js";

const OTP_PATTERN = /^\d{6}$/;

const otpSchema = z.string().trim().regex(OTP_PATTERN, "The code is 6 digits");

export const signUpSchema = z.object({
    displayName: z.string().trim().min(2, "Display name must be at least 2 characters"),
    userName: z.string().optional(),
    phoneNumber: pakistaniMobileSchema,
    password: strongPasswordSchema,
});

/** Sign in with either the phone number or the username, as on Instagram. */
export const loginSchema = z.object({
    identifier: z.string().trim().min(1, "Enter your phone number or username"),
    password: z.string().min(1, "Password is required"),
});

export const sendOtpSchema = z.object({
    phoneNumber: pakistaniMobileSchema,
});

export const verifyOtpSchema = z.object({
    phoneNumber: pakistaniMobileSchema,
    otp: otpSchema,
});

export const forgotPasswordSchema = z.object({
    phoneNumber: pakistaniMobileSchema,
});

export const resetPasswordSchema = z.object({
    phoneNumber: pakistaniMobileSchema,
    otp: otpSchema,
    newPassword: strongPasswordSchema,
});

export const updatePasswordSchema = z.object({
    oldPassword: z.string().min(1, "Current password is required"),
    newPassword: strongPasswordSchema,
});

export const updateProfileSchema = z.object({
    displayName: z.string().trim().min(2, "Display name must be at least 2 characters").optional(),
    phoneNumber: pakistaniMobileSchema.optional(),
});
