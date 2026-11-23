import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";
import type { StickerDesignOption } from "@/constants/sticker-designs";

interface StickerArtProps {
  design: StickerDesignOption;
  /** What the QR encodes; a sample link is fine for a preview. */
  qrValue: string;
  code: string;
  className?: string;
}

/** A sticker as it will be printed, so customers see what they are choosing. */
export function StickerArt({ design, qrValue, code, className }: StickerArtProps) {
  return (
    <figure
      className={cn("m-0 flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-[14%] border-[3px] p-[8%]", className)}
      style={{ background: design.face, color: design.text, borderColor: design.border }}
    >
      <figcaption className="text-sm font-extrabold tracking-tight">PakLink</figcaption>
      <span className="rounded-md bg-white p-1.5">
        <QRCodeSVG value={qrValue} level="H" size={64} marginSize={0} fgColor="#000000" bgColor="#FFFFFF" />
      </span>
      <span className="font-mono text-[10px] font-bold tracking-wider">{code}</span>
    </figure>
  );
}
