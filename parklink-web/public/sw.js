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

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    windowClients().then((clients) => {
      // The page the notification points to is already in front of the user: nothing to announce.
      const alreadyOnScreen = clients.some((client) => client.focused && isShowing(client, payload.url));
      if (alreadyOnScreen) return undefined;

      return self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/logo-light.png",
        badge: "/logo-light.png",
        // Notifications about the same chat replace each other, but still alert again.
        tag: payload.tag,
        renotify: Boolean(payload.tag),
        data: { url: payload.url },
      });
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
