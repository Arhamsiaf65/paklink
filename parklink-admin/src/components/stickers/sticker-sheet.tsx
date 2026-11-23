import type { CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import { STICKER_DESIGN_STYLES, type StickerDesignId } from "@/constants/sticker-designs";
import type { OrderPrintout, PrintableSticker } from "@/services/admin.service";

const PLAN_LABEL: Record<PrintableSticker["plan"], string> = { SIMPLE: "Simple", PRO: "Pro", PREMIUM: "Premium" };

const orderReference = (orderId: string) => `#${orderId.slice(0, 8).toUpperCase()}`;

/** One sticker as it is cut out: brand, the QR (high error correction, survives scuffs), the code and a hint. */
function StickerTile({ sticker, design }: { sticker: PrintableSticker; design: StickerDesignId }) {
  const { face, text, border } = STICKER_DESIGN_STYLES[design];
  const style = { "--sticker-face": face, "--sticker-text": text, "--sticker-border": border } as CSSProperties;
  return (
    <figure className="sticker-tile" style={style} aria-label={`Sticker ${sticker.code}`}>
      <figcaption className="sticker-brand">PakLink</figcaption>
      <span className="sticker-qr-panel">
        <QRCodeSVG value={sticker.scanUrl} level="H" size={144} marginSize={0} fgColor="#000000" bgColor="#FFFFFF" className="sticker-qr" />
      </span>
      <p className="sticker-hint">Scan to contact the owner</p>
      <p className="sticker-code">{sticker.code}</p>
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
            {order.quantity} × {PLAN_LABEL[order.plan]} sticker{order.quantity === 1 ? "" : "s"}, {STICKER_DESIGN_STYLES[order.design].name} design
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
