import { api } from "@/lib/api";
import { getPushSubscription } from "@/lib/web-push";

/** Links this browser's push subscription to the signed-in account (safe to repeat: the backend upserts). */
export const savePushSubscription = async (subscription: PushSubscription): Promise<void> => {
  await api.post("/push/subscribe", subscription.toJSON());
};

/**
 * Turns push off for this browser: the account stops receiving pushes here and the browser
 * forgets the subscription. Needs a valid session, so call it before signing out.
 */
export const removePushSubscription = async (): Promise<void> => {
  const subscription = await getPushSubscription();
  if (!subscription) return;
  await api.post("/push/unsubscribe", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
};
