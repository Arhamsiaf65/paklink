export type StickerDesignId = "CLASSIC" | "TEAL" | "MIDNIGHT";

export interface StickerDesignOption {
  /** Value the backend stores on the order; the admin prints the stickers in this design. */
  id: StickerDesignId;
  name: string;
  description: string;
}

/** The artwork of each design lives in components/stickers/sticker-face.tsx. */
export const STICKER_DESIGNS: StickerDesignOption[] = [
  { id: "CLASSIC", name: "Pearl", description: "Glossy white with teal accents. Clean and professional." },
  { id: "TEAL", name: "PakLink Teal", description: "The PakLink brand colour. Easy to spot on a windscreen." },
  { id: "MIDNIGHT", name: "Midnight", description: "Deep navy with white lettering. Looks sharp on dark glass." },
];

export const DEFAULT_STICKER_DESIGN: StickerDesignId = "CLASSIC";
