import { api } from "@/lib/api";

export type OrderStatus = "PENDING" | "PAID" | "PROCESSING" | "COMPLETED";

export interface StickerOrder {
  id: string;
  createdAt: string;
  plan: string;
  quantity: number;
  deliveryAddress?: string | null;
  status: OrderStatus;
  paymentMethod: "STRIPE" | "COD";
  totalAmount: number;
}

export const fetchOrderList = async (): Promise<StickerOrder[]> => (await api.get("/orders")).data.orders ?? [];

/** Orders are UUIDs; the first block is enough for people to quote to support. */
export const orderReference = (orderId: string) => `#${orderId.split("-")[0]?.toUpperCase()}`;

export interface NewOrder {
  plan: string;
  quantity: number;
  deliveryAddress: string;
  paymentMethod: StickerOrder["paymentMethod"];
}

/** Card orders come back with a Stripe PaymentIntent secret to finish payment in the browser. */
export async function createOrder(order: NewOrder): Promise<{ orderId: string; clientSecret: string | null }> {
  const response = await api.post("/orders", order);
  return { orderId: response.data.order.id, clientSecret: response.data.clientSecret ?? null };
}

/** After Stripe reports success; the backend re-checks the PaymentIntent before issuing stickers. */
export const confirmOrderPayment = async (orderId: string): Promise<void> => {
  await api.post(`/orders/${orderId}/confirm`);
};
