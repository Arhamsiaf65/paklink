"use client";

import { useCallback, useEffect, useState } from "react";
import { notify } from "@/lib/notify";
import { createPushSubscription, getPushSubscription, isPushSupported } from "@/lib/web-push";
import { removePushSubscription, savePushSubscription } from "@/services/push.service";

/**
 * - `checking`: not known yet (first render, before the browser is asked)
 * - `unsupported`: this browser cannot receive pushes (e.g. iOS Safari outside an installed app)
 * - `blocked`: the user denied notifications for this site in the browser
 * - `off` / `on`: whether this browser is subscribed
 */
export type PushStatus = "checking" | "unsupported" | "blocked" | "off" | "on";

const BLOCKED_MESSAGE = "Notifications are blocked for this site. Allow them in your browser's site settings, then try again.";

/** Push notifications for the signed-in user on this browser. */
export function usePushNotifications() {
  const [status, setStatus] = useState<PushStatus>("checking");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const detect = async (): Promise<PushStatus> => {
      if (!isPushSupported()) return "unsupported";
      if (Notification.permission === "denied") return "blocked";

      const subscription = await getPushSubscription();
      if (!subscription) return "off";

      // Re-link on every visit: covers a different account signing in on this browser
      // and a subscription the server no longer knows about.
      await savePushSubscription(subscription);
      return "on";
    };

    detect()
      .then((detected) => {
        if (!cancelled) setStatus(detected);
      })
      .catch((error) => {
        console.error("Could not read the push notification state", error);
        if (!cancelled) setStatus("off");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async () => {
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "denied") {
        setStatus("blocked");
        notify.warning(BLOCKED_MESSAGE);
        return;
      }
      // "default": the permission prompt was closed without an answer; nothing changed.
      if (permission !== "granted") return;

      const subscription = (await getPushSubscription()) ?? (await createPushSubscription());
      await savePushSubscription(subscription);
      setStatus("on");
      notify.success("Push notifications are on for this device");
    } catch (error) {
      console.error("Could not turn on push notifications", error);
      notify.error("Could not turn on push notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setLoading(true);
    try {
      await removePushSubscription();
      setStatus("off");
      notify.success("Push notifications are off for this device");
    } catch (error) {
      console.error("Could not turn off push notifications", error);
      notify.error("Could not turn off push notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { status, loading, enable, disable };
}
