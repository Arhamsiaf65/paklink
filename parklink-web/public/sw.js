/* PakLink service worker: shows push notifications and opens the right page when one is clicked. */

const DEFAULT_PAYLOAD = { title: "PakLink", body: "You have a new notification.", url: "/" };

const readPayload = (event) => {
  try {
    return { ...DEFAULT_PAYLOAD, ...event.data.json() };
  } catch (error) {
    console.warn("[sw] Push payload was not valid JSON; showing the default notification", error);
    return DEFAULT_PAYLOAD;
  }
};

const windowClients = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

const isShowing = (client, path) => new URL(client.url).pathname === path;

/** A call stops ringing after this long (the server also stops holding it), so a stale "Answer" never lingers. */
const RING_DURATION_MS = 60_000;
const RING_VIBRATION = [500, 250, 500, 250, 500, 250, 500, 250, 500];

const closeAfter = (tag, delayMs) =>
  new Promise((resolve) => {
    setTimeout(async () => {
      const shown = await self.registration.getNotifications({ tag });
      shown.forEach((notification) => notification.close());
      resolve();
    }, delayMs);
  });

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    windowClients().then((clients) => {
      // The page the notification points to is already in front of the user: nothing to announce.
      const alreadyOnScreen = clients.some((client) => client.focused && isShowing(client, payload.url));
      if (alreadyOnScreen) return undefined;

      const shown = self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/logo-light.png",
        badge: "/logo-light.png",
        // Notifications about the same chat replace each other, but still alert again.
        tag: payload.tag,
        renotify: Boolean(payload.tag),
        data: { url: payload.url },
        // A call stays on screen, vibrates like a ring and offers one tap to answer.
        ...(payload.ring ? { requireInteraction: true, vibrate: RING_VIBRATION, actions: [{ action: "answer", title: "Answer" }], silent: false } : {}),
      });
      return payload.ring && payload.tag ? shown.then(() => closeAfter(payload.tag, RING_DURATION_MS)) : shown;
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";

  event.waitUntil(
    windowClients().then((clients) => {
      const open = clients.find((client) => isShowing(client, url));
      if (open) return open.focus();
      return self.clients.openWindow(url);
    }),
  );
});
