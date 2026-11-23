import { lightPalette } from "@/theme/palette";

export type StickerDesignId = "CLASSIC" | "TEAL" | "MIDNIGHT";

export interface StickerDesignStyle {
  name: string;
  face: string;
  text: string;
  border: string;
}

/**
 * How each design the customer can choose is printed. Fixed colours, not theme tokens: the sticker goes onto paper
 * whatever the admin's light/dark mode. Mirrors parklink-web/src/constants/sticker-designs.ts.
 */
export const STICKER_DESIGN_STYLES: Record<StickerDesignId, StickerDesignStyle> = {
  CLASSIC: { name: "Classic", face: "#FFFFFF", text: "#000000", border: "#000000" },
  TEAL: { name: "PakLink Teal", face: lightPalette.primary, text: "#FFFFFF", border: lightPalette.primary },
  MIDNIGHT: { name: "Midnight", face: lightPalette.ink, text: "#FFFFFF", border: lightPalette.ink },
};
