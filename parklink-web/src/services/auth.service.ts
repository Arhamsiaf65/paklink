import { api } from "@/lib/api";
import type { useAuthStore } from "@/store/use-auth-store";

type SessionUser = NonNullable<ReturnType<typeof useAuthStore.getState>["user"]>;

/** Sign in with the phone number (any common spelling) or the username, as on Instagram. */
export interface Credentials {
  identifier: string;
  password: string;
}

export interface NewAccount {
  displayName: string;
  phoneNumber: string;
  password: string;
}

export interface PasswordReset {
  phoneNumber: string;
  otp: string;
  newPassword: string;
}

export interface AuthSession {
  accessToken: string;
  user: SessionUser;
}

export const signIn = async (credentials: Credentials): Promise<AuthSession> => (await api.post("/auth/signin", credentials)).data;

export const sendSignUpCode = async (phoneNumber: string): Promise<void> => {
  await api.post("/auth/send-otp", { phoneNumber });
};

/** Confirms the phone with its one-time code, then creates the account (which also signs in). */
export async function verifyAndSignUp(account: NewAccount, otp: string): Promise<AuthSession> {
  await api.post("/auth/verify-otp", { phoneNumber: account.phoneNumber, otp });
  return (await api.post("/auth/signup", account)).data;
}

/** Texts a reset code if the number has an account; the response is the same either way. */
export const sendPasswordResetCode = async (phoneNumber: string): Promise<void> => {
  await api.post("/auth/forgot-password", { phoneNumber });
};

export const resetPassword = async (reset: PasswordReset): Promise<void> => {
  await api.post("/auth/reset-password", reset);
};
