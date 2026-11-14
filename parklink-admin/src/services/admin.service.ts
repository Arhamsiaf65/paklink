import { api } from "@/lib/api";

export interface PlatformUser {
  id: string;
  displayName: string | null;
  phoneNumber: string | null;
  systemRole: string;
  createdAt: string;
  _count: { assets: number; orders: number };
}

export interface PlatformOrder {
  id: string;
  totalAmount: number;
  status: "PENDING" | "PAID" | "PROCESSING" | "COMPLETED";
  paymentMethod: "STRIPE" | "COD";
  quantity: number;
  deliveryAddress: string | null;
  createdAt: string;
  user: { displayName: string | null; phoneNumber: string | null } | null;
}

export interface SupportQuery {
  id: string;
  subject: string;
  message: string;
  status: "OPEN" | "RESOLVED";
  createdAt: string;
}

export interface PlatformEvent {
  id: string;
  name: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  startsAt: string;
  endsAt: string;
  organization: { name: string } | null;
}

export const fetchUsers = async (): Promise<PlatformUser[]> => (await api.get("/admin/users")).data;

export const fetchOrders = async (): Promise<PlatformOrder[]> => (await api.get("/admin/orders")).data;

/** Cash orders are paid on delivery, so staff confirm them; that is what issues the stickers. */
export const confirmCashOrder = async (orderId: string): Promise<void> => {
  await api.patch(`/admin/orders/${orderId}/confirm-cash`);
};

export const fetchQueries = async (): Promise<SupportQuery[]> => (await api.get("/admin/queries")).data;

export const resolveQuery = async (queryId: string): Promise<void> => {
  await api.patch(`/admin/queries/${queryId}/resolve`);
};

export const fetchEvents = async (): Promise<PlatformEvent[]> => (await api.get("/admin/events/core/all")).data.data.events;

/** Marks a cash-paid event as paid, which lets it go live. */
export const approveEvent = async (eventId: string): Promise<void> => {
  await api.patch(`/admin/events/core/approve/${eventId}`);
};
