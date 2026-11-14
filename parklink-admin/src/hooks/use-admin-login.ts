"use client";

import { useMutation } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { useAuthStore } from "@/lib/store/useAuthStore";
import { adminLogin, type AdminCredentials } from "@/services/admin-auth.service";

/** Signs the admin in, keeps the session in the auth store, then runs `onSignedIn`. */
export function useAdminLogin(onSignedIn: () => void) {
  const setAuth = useAuthStore((state) => state.setAuth);
  return useMutation({
    mutationFn: (credentials: AdminCredentials) => adminLogin(credentials),
    onSuccess: ({ user, token }) => {
      setAuth(user, token);
      onSignedIn();
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Login failed. Please try again.")),
  });
}
