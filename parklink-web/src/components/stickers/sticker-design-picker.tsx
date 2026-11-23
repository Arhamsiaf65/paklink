"use client";

import { Radio } from "antd";
import { STICKER_DESIGNS, type StickerDesignId } from "@/constants/sticker-designs";
import { StickerFace } from "./sticker-face";

interface StickerDesignPickerProps {
  value?: StickerDesignId;
  onChange?: (design: StickerDesignId) => void;
}

const SAMPLE_QR = "https://paklink.example/scan/PLK-SAMPLE";

/** The sticker designs shown as the real thing, one per row; works as an Ant Design form control. */
export function StickerDesignPicker({ value, onChange }: StickerDesignPickerProps) {
  return (
    <Radio.Group value={value} onChange={(event) => onChange?.(event.target.value as StickerDesignId)} className="!flex !flex-col !gap-3" aria-label="Sticker design">
      {STICKER_DESIGNS.map((design) => (
        <Radio key={design.id} value={design.id} className="!m-0 !flex !w-full !items-center rounded-lg border border-line !p-3 [&>span:last-child]:w-full">
          <span className="flex items-center gap-4">
            <span className="w-44 shrink-0 sm:w-56">
              <StickerFace design={design.id} qrValue={SAMPLE_QR} code="PLK-XXXX-XXXX" style={{ boxShadow: "0 6px 16px rgba(13, 27, 48, 0.18)" }} />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-text">{design.name}</span>
              <span className="block text-sm text-text-dim">{design.description}</span>
            </span>
          </span>
        </Radio>
      ))}
    </Radio.Group>
  );
}
