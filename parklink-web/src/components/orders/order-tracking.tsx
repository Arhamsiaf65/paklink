import { Steps } from "antd";
import { formatDate } from "@/lib/dates";
import { deliveryStage, isAwaitingPayment } from "@/lib/order-tracking";
import type { StickerOrder } from "@/services/order.service";

/** The order's journey: placed, printed and packed, with the courier, delivered. */
export function OrderTracking({ order }: { order: StickerOrder }) {
  if (order.status === "CANCELLED") {
    return <p className="m-0 text-sm text-text-dim">This order was cancelled.</p>;
  }
  if (isAwaitingPayment(order)) {
    return <p className="m-0 text-sm text-text-dim">Your order will be prepared once the card payment is complete.</p>;
  }
  const { step } = deliveryStage(order);
  const dispatchedText = order.courier ? `${order.courier} · Tracking ${order.trackingNumber ?? "pending"}` : undefined;

  return (
    <div className="max-w-2xl">
      <Steps
        size="small"
        responsive={false}
        current={step}
        items={[
          { title: "Order placed", content: formatDate(order.createdAt) },
          { title: "Printed & packed", content: order.printedAt ? formatDate(order.printedAt) : undefined },
          { title: "On the way", content: order.dispatchedAt ? formatDate(order.dispatchedAt) : undefined },
          { title: "Delivered", content: order.deliveredAt ? formatDate(order.deliveredAt) : undefined },
        ]}
      />
      {dispatchedText && <p className="mb-0 mt-3 text-sm text-text">{dispatchedText}</p>}
    </div>
  );
}
