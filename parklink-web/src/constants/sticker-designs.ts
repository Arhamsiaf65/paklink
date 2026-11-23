import { lightPalette } from "@/theme/palette";

export type StickerDesignId = "CLASSIC" | "TEAL" | "MIDNIGHT";

export interface StickerDesignOption {
  /** Value the backend stores on the order; the admin prints the stickers in this design. */
  id: StickerDesignId;
  name: string;
  description: string;
  /** Sticker face and text colours. The QR always sits on a white panel so it scans in any design. */
  face: string;
  text: string;
  border: string;
}

/** Must stay in step with the print styles in parklink-admin (`.sticker-tile--*` in globals.css). */
export const STICKER_DESIGNS: StickerDesignOption[] = [
  { id: "CLASSIC", name: "Classic", description: "White with a black outline. Plain and legible.", face: "#FFFFFF", text: "#000000", border: "#000000" },
  { id: "TEAL", name: "PakLink Teal", description: "The PakLink brand colour. Easy to spot on a windscreen.", face: lightPalette.primary, text: "#FFFFFF", border: lightPalette.primary },
  { id: "MIDNIGHT", name: "Midnight", description: "Deep navy with white lettering. Looks sharp on dark glass.", face: lightPalette.ink, text: "#FFFFFF", border: lightPalette.ink },
];

export const DEFAULT_STICKER_DESIGN: StickerDesignId = "CLASSIC";
