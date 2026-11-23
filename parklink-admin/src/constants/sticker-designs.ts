export type StickerDesignId = "CLASSIC" | "TEAL" | "MIDNIGHT";

/** Display names of the designs a customer can choose; the artwork is in components/stickers/sticker-face.tsx. */
export const STICKER_DESIGN_NAMES: Record<StickerDesignId, string> = {
  CLASSIC: "Pearl",
  TEAL: "PakLink Teal",
  MIDNIGHT: "Midnight",
};
