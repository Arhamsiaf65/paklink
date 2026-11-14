"use client";

import { QRCodeSVG } from "qrcode.react";

/** Demo payload only — the marketing visual must never encode a real owner's scan link. */
const DEMO_TAG_PAYLOAD = "PAKLINK-DEMO-TAG";

/**
 * The QR exactly as printed on real tags (see dashboard/stickers): level-H
 * error correction so the centre "P" badge doesn't break scanning.
 */
export function TagQr({ size, className }: { size: number; className?: string }) {
  const badge = Math.round(size * 0.22);
  return (
    <div className={`relative bg-white ${className ?? ""}`} style={{ width: size, height: size }}>
      <QRCodeSVG value={DEMO_TAG_PAYLOAD} size={size} level="H" fgColor="#000000" bgColor="#ffffff" />
      <span
        aria-hidden
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-black text-amber font-bold flex items-center justify-center ring-2 ring-white"
        style={{ width: badge, height: badge, fontSize: Math.round(badge * 0.55) }}
      >
        P
      </span>
    </div>
  );
}

interface SmartTagStickerProps {
  /** Rendered width in px; everything inside scales from it. */
  width: number;
  className?: string;
  /** Mini stickers drop the caption so they stay legible at small sizes. */
  showCaption?: boolean;
}

/** The windshield sticker: amber band, wordmark, QR, call to action. Always light — it's a physical object. */
export function SmartTagSticker({ width, className, showCaption = true }: SmartTagStickerProps) {
  const qrSize = Math.round(width * 0.68);
  const scale = width / 160;
  return (
    <div
      className={`relative bg-white rounded-[10%/7.5%] overflow-hidden flex flex-col items-center shadow-[0_18px_40px_-12px_rgba(0,0,0,0.55)] ${className ?? ""}`}
      style={{ width, paddingBottom: 12 * scale }}
    >
      <span className="w-full bg-amber" style={{ height: 9 * scale }} />
      <span
        className="flex items-center font-display font-bold tracking-tight text-black"
        style={{ fontSize: 15 * scale, marginTop: 9 * scale, marginBottom: 8 * scale }}
      >
        <img src="/logo-light.png" alt="" style={{ width: 18 * scale, height: 18 * scale }} />
        <span className="-ml-[0.15em]">
          ak<span className="text-amber-deep">Link</span>
        </span>
      </span>
      <TagQr size={qrSize} />
      {showCaption && (
        <span className="text-center leading-tight" style={{ marginTop: 9 * scale }}>
          <span className="block font-mono uppercase tracking-[0.12em] text-[#565D68]" style={{ fontSize: 7.5 * scale }}>
            Privacy first
          </span>
          <span className="block font-bold text-black" style={{ fontSize: 11 * scale }}>
            Scan to contact owner
          </span>
        </span>
      )}
    </div>
  );
}
