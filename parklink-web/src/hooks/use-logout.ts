"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/use-auth-store";
import { removePushSubscription } from "@/services/push.service";

/** Ends the session on the server (revoking the refresh cookie) and clears the local token. */
export function useLogout() {
  const router = useRouter();
  const clearAuth = useAuthStore((state) => state.clearAuth);

  return useCallback(async () => {
    try {
      // A signed-out browser must stop receiving this account's notifications.
      await removePushSubscription();
    } catch (error) {
      console.error("Could not remove this device's push subscription", error);
    }
    try {
      await api.post("/auth/logout");
    } catch (error) {
      // The local session is cleared either way; the refresh cookie simply expires on its own.
      console.error("Logout request failed", error);
    } finally {
      clearAuth();
      router.push("/sign-in");
    }
  }, [clearAuth, router]);
}
