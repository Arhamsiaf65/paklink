/**
 * Thin wrappers around the browser's Web Push APIs (service worker + PushManager).
 * Nothing here talks to our backend; see services/push.service.ts for that.
 */

const SERVICE_WORKER_URL = "/sw.js";

export const isPushSupported = (): boolean =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Registers the service worker (a no-op when it already is) and waits until it can receive pushes. */
const getRegistration = async (): Promise<ServiceWorkerRegistration> => {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  return navigator.serviceWorker.ready;
};

/** This browser's push subscription, or null when push is off here. */
export const getPushSubscription = async (): Promise<PushSubscription | null> => {
  if (!isPushSupported()) return null;
  const registration = await getRegistration();
  return registration.pushManager.getSubscription();
};

/** VAPID keys are URL-safe base64; PushManager wants the raw bytes. */
const decodeVapidKey = (key: string): Uint8Array<ArrayBuffer> => {
  const padding = "=".repeat((4 - (key.length % 4)) % 4);
  const base64 = (key + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
};

/** Creates this browser's push subscription. The notification permission must already be granted. */
export const createPushSubscription = async (): Promise<PushSubscription> => {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) throw new Error("NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set");

  const registration = await getRegistration();
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey) });
};
