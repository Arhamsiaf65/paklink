"use client";

import { Radio } from "antd";
import { STICKER_DESIGNS, type StickerDesignId } from "@/constants/sticker-designs";
import { StickerArt } from "./sticker-art";

interface StickerDesignPickerProps {
  value?: StickerDesignId;
  onChange?: (design: StickerDesignId) => void;
}

const SAMPLE_QR = "https://paklink.example/scan/PLK-SAMPLE";

/** Three sticker designs shown as the real thing; works as an Ant Design form control. */
export function StickerDesignPicker({ value, onChange }: StickerDesignPickerProps) {
  return (
    <Radio.Group value={value} onChange={(event) => onChange?.(event.target.value as StickerDesignId)} className="!grid !grid-cols-3 !gap-3" aria-label="Sticker design">
      {STICKER_DESIGNS.map((design) => (
        <Radio key={design.id} value={design.id} className="!m-0 !flex !flex-col !items-center rounded-md border border-line !p-2 text-center [&>span:last-child]:w-full [&_.ant-radio]:!hidden">
          <StickerArt design={design} qrValue={SAMPLE_QR} code="PLK-XXXX-XXXX" />
          <span className="mt-2 block text-sm font-semibold text-text">{design.name}</span>
        </Radio>
      ))}
    </Radio.Group>
  );
}
