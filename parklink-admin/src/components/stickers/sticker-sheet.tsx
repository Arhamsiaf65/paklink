import { STICKER_DESIGN_NAMES, type StickerDesignId } from "@/constants/sticker-designs";
import { StickerFace } from "./sticker-face";
import type { OrderPrintout, PrintableSticker } from "@/services/admin.service";

const PLAN_LABEL: Record<PrintableSticker["plan"], string> = { SIMPLE: "Simple", PRO: "Pro", PREMIUM: "Premium" };

const orderReference = (orderId: string) => `#${orderId.slice(0, 8).toUpperCase()}`;

/** One sticker as it is cut out: the premium face in the customer's chosen design, on a dashed cut line. */
function StickerTile({ sticker, design }: { sticker: PrintableSticker; design: StickerDesignId }) {
  return (
    <figure className="sticker-tile" aria-label={`Sticker ${sticker.code}`}>
      <StickerFace design={design} qrValue={sticker.scanUrl} code={sticker.code} />
    </figure>
  );
}

/** Who and where the parcel goes to, printed ahead of the stickers so the sheet doubles as a packing slip. */
function PackingSlip({ order }: Pick<OrderPrintout, "order">) {
  return (
    <section className="sticker-slip" aria-label="Packing slip">
      <h2>Sticker order {orderReference(order.id)}</h2>
      <dl>
        <div>
          <dt>Customer</dt>
          <dd>{order.user?.displayName || "Unknown customer"}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{order.user?.phoneNumber || "—"}</dd>
        </div>
        <div>
          <dt>Deliver to</dt>
          <dd>{order.deliveryAddress || "No address on file"}</dd>
        </div>
        <div>
          <dt>Items</dt>
          <dd>
            {order.quantity} × {PLAN_LABEL[order.plan]} sticker{order.quantity === 1 ? "" : "s"}, {STICKER_DESIGN_NAMES[order.design]} design
          </dd>
        </div>
        <div>
          <dt>Payment</dt>
          <dd>{order.paymentMethod === "COD" ? "Cash on delivery: collect on handover" : "Paid by card"}</dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * The printable sheet for one order: a packing slip followed by a grid of cut-out stickers.
 * Always black on white, whatever the app theme, because it goes onto paper (see `.sticker-*` in globals.css).
 */
export function StickerSheet({ order, stickers }: OrderPrintout) {
  return (
    <div className="sticker-sheet">
      <PackingSlip order={order} />
      <div className="sticker-grid">
        {stickers.map((sticker) => (
          <StickerTile key={sticker.id} sticker={sticker} design={order.design} />
        ))}
      </div>
    </div>
  );
}
