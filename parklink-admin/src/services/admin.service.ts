import type { StickerDesignId } from "@/constants/sticker-designs";
import { api } from "@/lib/api";

export interface PlatformUser {
  id: string;
  displayName: string | null;
  phoneNumber: string | null;
  systemRole: string;
  createdAt: string;
  _count: { assets: number; orders: number };
}

export type OrderFulfilment = "NEW" | "PRINTED" | "DISPATCHED" | "DELIVERED";

export interface PlatformOrder {
  id: string;
  totalAmount: number;
  status: "PENDING" | "PAID" | "PROCESSING" | "COMPLETED" | "CANCELLED";
  paymentMethod: "STRIPE" | "COD";
  quantity: number;
  deliveryAddress: string | null;
  createdAt: string;
  design: StickerDesignId;
  fulfilment: OrderFulfilment;
  courier: string | null;
  trackingNumber: string | null;
  printedAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  user: { displayName: string | null; phoneNumber: string | null } | null;
}

export interface SupportQuery {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  subject: string;
  message: string;
  status: "OPEN" | "RESOLVED";
  reply: string | null;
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

export interface PrintableSticker {
  id: string;
  /** Public identifier printed under the QR, e.g. PLK-7KQ2-M9XD. */
  code: string;
  plan: "SIMPLE" | "PRO" | "PREMIUM";
  /** The absolute link the QR must carry; built by the backend from the public site address. */
  scanUrl: string;
}

export interface OrderPrintout {
  order: {
    id: string;
    plan: PrintableSticker["plan"];
    quantity: number;
    status: PlatformOrder["status"];
    paymentMethod: PlatformOrder["paymentMethod"];
    deliveryAddress: string | null;
    design: StickerDesignId;
    fulfilment: OrderFulfilment;
    courier: string | null;
    trackingNumber: string | null;
    user: { displayName: string | null; phoneNumber: string | null } | null;
  };
  stickers: PrintableSticker[];
}

/** The stickers an order issued, ready to print and post. Empty until the order is paid. */
export const fetchOrderStickers = async (orderId: string): Promise<OrderPrintout> => (await api.get(`/admin/orders/${orderId}/stickers`)).data;

/** Several orders for one combined print run. */
export const fetchBulkOrderStickers = async (orderIds: string[]): Promise<{ orders: OrderPrintout[] }> =>
  (await api.post("/admin/orders/stickers", { orderIds })).data;

/** After a bulk print run: marks the selected orders printed; unpaid, cancelled and already-printed ones are skipped. */
export const markOrdersPrinted = async (orderIds: string[]): Promise<{ printed: number; skipped: number }> =>
  (await api.post("/admin/orders/printed", { orderIds })).data;

export interface DispatchDetails {
  courier: string;
  trackingNumber: string;
}

/** The admin has printed the batch. */
export const markOrderPrinted = async (orderId: string): Promise<void> => {
  await api.post(`/admin/orders/${orderId}/printed`);
};

/** The parcel is with a courier; the customer is texted the tracking number. */
export const dispatchOrder = async ({ orderId, ...details }: DispatchDetails & { orderId: string }): Promise<void> => {
  await api.post(`/admin/orders/${orderId}/dispatch`, details);
};

export const markOrderDelivered = async (orderId: string): Promise<void> => {
  await api.post(`/admin/orders/${orderId}/delivered`);
};

export const fetchQueries = async (): Promise<SupportQuery[]> => (await api.get("/admin/queries")).data;

/** Closes a query; the reply, if any, is shown to the user in their app and texted to them. */
export const resolveQuery = async ({ queryId, reply }: { queryId: string; reply?: string }): Promise<void> => {
  await api.patch(`/admin/queries/${queryId}/resolve`, { reply });
};

export const fetchEvents = async (): Promise<PlatformEvent[]> => (await api.get("/admin/events/core/all")).data.data.events;

/** Marks a cash-paid event as paid, which lets it go live. */
export const approveEvent = async (eventId: string): Promise<void> => {
  await api.patch(`/admin/events/core/approve/${eventId}`);
};

export type ReportType = "summary" | "orders" | "fulfilment" | "users" | "events" | "support";

/** Downloads a report as a PDF; `from` and `to` are calendar days (YYYY-MM-DD) and either may be left out. */
export async function downloadReport(type: ReportType, period: { from?: string; to?: string }): Promise<void> {
  const response = await api.get(`/admin/reports/${type}`, { params: period, responseType: "blob" });
  const disposition: string = response.headers["content-disposition"] ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `paklink-${type}.pdf`;

  const url = URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
