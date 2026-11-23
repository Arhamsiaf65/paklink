import type { OrderFulfilment, StickerOrder } from "@/services/order.service";

export interface DeliveryStage {
  fulfilment: OrderFulfilment;
  /** Short label for tags and tables. */
  label: string;
  /** Position on the four-step tracker (0-3). */
  step: number;
}

const STAGES: Record<OrderFulfilment, DeliveryStage> = {
  NEW: { fulfilment: "NEW", label: "Preparing", step: 0 },
  PRINTED: { fulfilment: "PRINTED", label: "Packing", step: 1 },
  DISPATCHED: { fulfilment: "DISPATCHED", label: "On the way", step: 2 },
  DELIVERED: { fulfilment: "DELIVERED", label: "Delivered", step: 3 },
};

/** Where an order's parcel is. Orders completed before tracking existed count as delivered. */
export function deliveryStage(order: Pick<StickerOrder, "fulfilment" | "status">): DeliveryStage {
  return order.status === "COMPLETED" ? STAGES.DELIVERED : STAGES[order.fulfilment];
}

/** A card order that has not been paid has nothing to prepare yet. */
export const isAwaitingPayment = (order: Pick<StickerOrder, "status" | "paymentMethod">): boolean =>
  order.status === "PENDING" && order.paymentMethod === "STRIPE";
