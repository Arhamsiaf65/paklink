import { api } from "@/lib/api";

/** One conversation (sticker scan or event incident) the owner should know about. */
export interface OwnerNotification {
  id: string;
  kind: "CHAT" | "EVENT_INCIDENT";
  /** False once the conversation has expired or was closed. */
  active: boolean;
  /** Plate (or event vehicle code) the conversation is about. */
  vehicle: string | null;
  /** The other person's latest text message, if any. */
  preview: string | null;
  lastActivityAt: string;
  read: boolean;
  /** Path of the owner's side of the conversation. */
  chatPath: string;
}

export const fetchNotifications = async (): Promise<OwnerNotification[]> => (await api.get("/notifications")).data.notifications;

export const markNotificationRead = async (id: string): Promise<void> => {
  await api.post(`/notifications/${id}/read`);
};

export const markAllNotificationsRead = async (): Promise<void> => {
  await api.post("/notifications/read-all");
};

export const clearNotification = async (id: string): Promise<void> => {
  await api.delete(`/notifications/${id}`);
};

export const clearAllNotifications = async (): Promise<void> => {
  await api.delete("/notifications");
};
