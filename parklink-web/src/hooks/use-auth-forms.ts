"use client";

import { useMutation } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { useAuthStore } from "@/store/use-auth-store";
import {
  resetPassword,
  sendPasswordResetCode,
  sendSignUpCode,
  signIn,
  verifyAndSignUp,
  type AuthSession,
  type Credentials,
  type NewAccount,
  type PasswordReset,
} from "@/services/auth.service";

/** Only same-site paths are followed, so a crafted link cannot bounce people to another site. */
export function safeRedirectPath(redirect: string | null, fallback = "/dashboard"): string {
  return redirect && redirect.startsWith("/") && !redirect.startsWith("//") ? redirect : fallback;
}

function useStoreSession() {
  const setAuth = useAuthStore((state) => state.setAuth);
  return (session: AuthSession) => {
    if (session.accessToken) setAuth(session.accessToken, session.user);
  };
}

export function useSignIn(onSignedIn: () => void) {
  const storeSession = useStoreSession();
  return useMutation({
    mutationFn: (credentials: Credentials) => signIn(credentials),
    onSuccess: (session) => {
      storeSession(session);
      notify.success("Welcome back!");
      onSignedIn();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "An error occurred during sign in.")),
  });
}

export function useSendSignUpCode(onSent: () => void) {
  return useMutation({
    mutationFn: (phoneNumber: string) => sendSignUpCode(phoneNumber),
    onSuccess: () => {
      notify.success("Verification code sent to your phone.");
      onSent();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to send the verification code.")),
  });
}

export function useVerifyAndSignUp(onSignedUp: () => void) {
  const storeSession = useStoreSession();
  return useMutation({
    mutationFn: ({ account, otp }: { account: NewAccount; otp: string }) => verifyAndSignUp(account, otp),
    onSuccess: (session) => {
      storeSession(session);
      notify.success("Account created successfully!");
      onSignedUp();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "An error occurred during sign up.")),
  });
}

/** Per-call `onSuccess` (passed to `mutate`) moves the form on; resending stays on the same step. */
export function useSendPasswordResetCode() {
  return useMutation({
    mutationFn: (phoneNumber: string) => sendPasswordResetCode(phoneNumber),
    onSuccess: () => notify.success("If this number has an account, a reset code is on its way."),
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to send the reset code.")),
  });
}

export function useResetPassword(onReset: () => void) {
  return useMutation({
    mutationFn: (reset: PasswordReset) => resetPassword(reset),
    onSuccess: () => {
      notify.success("Password updated. Sign in with your new password.");
      onReset();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to reset the password.")),
  });
}
