"use client";

import { useEffect } from "react";
import { refreshAccessToken } from "@/lib/api";
import { useAuthStore } from "@/store/use-auth-store";

/** Renew the access token when less than this is left, so the first request after a pause does not have to. */
const RENEW_WHEN_LEFT_MS = 2 * 60 * 1000;

/** Milliseconds until a JWT expires, or 0 when it cannot be read. */
function msUntilExpiry(token: string | null): number {
  if (!token) return 0;
  try {
    const payload = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number };
    return payload.exp ? payload.exp * 1000 - Date.now() : 0;
  } catch {
    return 0;
  }
}

/**
 * Keeps a signed-in user signed in while the app sits in the background (the installed app, a phone in a pocket).
 * Whenever the app comes back to the foreground or the network returns, the access token is renewed from the
 * refresh cookie if it is about to expire; failures are left to the normal request handling to deal with.
 */
export function useSessionKeepAlive() {
  useEffect(() => {
    const renewIfNeeded = () => {
      if (document.visibilityState !== "visible") return;
      const { isAuthenticated, accessToken } = useAuthStore.getState();
      if (!isAuthenticated || msUntilExpiry(accessToken) > RENEW_WHEN_LEFT_MS) return;
      refreshAccessToken().catch((error) => console.warn("[session] Could not renew the session yet; will retry", error));
    };

    renewIfNeeded();
    document.addEventListener("visibilitychange", renewIfNeeded);
    window.addEventListener("online", renewIfNeeded);
    const interval = window.setInterval(renewIfNeeded, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", renewIfNeeded);
      window.removeEventListener("online", renewIfNeeded);
      window.clearInterval(interval);
    };
  }, []);
}
