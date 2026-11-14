"use client";

import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Button, Input, InputNumber, Tooltip } from "antd";
import { DeleteOutlined, MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { ParkingAreaBlock, type BlockSlot } from "@/components/events/parking-area-block";
import { areaCode, canvasSize, countSlots, MAX_AREAS, MAX_ROWS_PER_AREA, MAX_SLOTS_PER_ROW, newAreaDraft } from "@/lib/parking-layout";
import { cn } from "@/lib/utils";
import type { ParkingAreaDraft } from "@/types/parking";

interface ParkingLayoutEditorProps {
  value?: ParkingAreaDraft[];
  onChange?: (areas: ParkingAreaDraft[]) => void;
  /** After payment: areas can be renamed, moved and shrunk, but not added, removed or grown. */
  countsLocked?: boolean;
  className?: string;
}

const DRAG_MARGIN_PX = 8;

/** Spaces of one area, labelled the way the gate will say them (A-3-07). */
const slotsOf = (area: ParkingAreaDraft, areaIndex: number): BlockSlot[][] =>
  area.rowSlotCounts.map((count, rowIndex) =>
    Array.from({ length: count }, (_, columnIndex) => {
      const label = `${areaCode(areaIndex)}-${rowIndex + 1}-${String(columnIndex + 1).padStart(2, "0")}`;
      return { key: label, label };
    }),
  );

/**
 * Draw the parking the way the space really is: add areas, give each row its own number of cars,
 * and drag the areas around to match the venue. Controlled (value/onChange), so it works as an antd form field.
 */
export function ParkingLayoutEditor({ value = [], onChange, countsLocked = false, className }: ParkingLayoutEditorProps) {
  const areas = value;
  const dragRef = useRef<{ key: string; startX: number; startY: number; originX: number; originY: number } | null>(null);

  const update = useCallback((next: ParkingAreaDraft[]) => onChange?.(next), [onChange]);
  const patchArea = (key: string, changes: Partial<ParkingAreaDraft>) =>
    update(areas.map((area) => (area.key === key ? { ...area, ...changes } : area)));

  const startDrag = (area: ParkingAreaDraft) => (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { key: area.key, startX: event.clientX, startY: event.clientY, originX: area.posX, originY: area.posY };
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    patchArea(drag.key, {
      posX: Math.max(DRAG_MARGIN_PX, Math.round(drag.originX + event.clientX - drag.startX)),
      posY: Math.max(DRAG_MARGIN_PX, Math.round(drag.originY + event.clientY - drag.startY)),
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const canvas = canvasSize(areas);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="space-y-3">
          {areas.map((area, areaIndex) => (
            <div key={area.key} className="rounded-md border border-line p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary-soft font-semibold text-primary-text" title="Area letter in space numbers">
                  {areaCode(areaIndex)}
                </span>
                <Input
                  aria-label="Area name"
                  value={area.name}
                  maxLength={60}
                  onChange={(event) => patchArea(area.key, { name: event.target.value })}
                />
                <Tooltip title={countsLocked ? "Areas cannot be removed after payment" : "Remove this area"}>
                  <Button type="text" danger disabled={countsLocked} aria-label={`Remove ${area.name}`} icon={<DeleteOutlined />} onClick={() => update(areas.filter((other) => other.key !== area.key))} />
                </Tooltip>
              </div>

              <div className="space-y-2">
                {area.rowSlotCounts.map((count, rowIndex) => (
                  <div key={rowIndex} className="flex items-center gap-2">
                    <span className="w-14 text-sm text-text-dim">Row {rowIndex + 1}</span>
                    <InputNumber
                      aria-label={`Spaces in row ${rowIndex + 1} of ${area.name}`}
                      min={1}
                      max={area.savedRowSlotCounts?.[rowIndex] ?? MAX_SLOTS_PER_ROW}
                      value={count}
                      onChange={(next) =>
                        patchArea(area.key, { rowSlotCounts: area.rowSlotCounts.map((existing, index) => (index === rowIndex ? (next ?? 1) : existing)) })
                      }
                      className="!w-20"
                    />
                    <span className="text-sm text-text-dim">cars</span>
                    <Tooltip title="Remove this row">
                      <Button
                        type="text"
                        size="small"
                        aria-label={`Remove row ${rowIndex + 1} of ${area.name}`}
                        icon={<MinusCircleOutlined />}
                        disabled={area.rowSlotCounts.length === 1 || (countsLocked && rowIndex !== area.rowSlotCounts.length - 1)}
                        onClick={() => patchArea(area.key, { rowSlotCounts: area.rowSlotCounts.filter((_, index) => index !== rowIndex) })}
                      />
                    </Tooltip>
                  </div>
                ))}
              </div>
              <Button
                type="dashed"
                size="small"
                block
                className="!mt-2"
                icon={<PlusOutlined />}
                disabled={countsLocked || area.rowSlotCounts.length >= MAX_ROWS_PER_AREA}
                onClick={() => patchArea(area.key, { rowSlotCounts: [...area.rowSlotCounts, area.rowSlotCounts.at(-1) ?? 8] })}
              >
                Add a row
              </Button>
            </div>
          ))}
          <Button block icon={<PlusOutlined />} disabled={countsLocked || areas.length >= MAX_AREAS} onClick={() => update([...areas, newAreaDraft(areas)])}>
            Add a parking area
          </Button>
        </div>

        <div className="min-w-0">
          <p className="mb-2 text-sm text-text-dim">Drag an area by its title to place it like the real space. {countSlots(areas)} spaces in total.</p>
          <div className="overflow-auto rounded-md border border-line bg-paper-dim" style={{ maxHeight: 460 }}>
            <div className="relative" style={{ width: canvas.width, height: canvas.height }}>
              {areas.map((area, areaIndex) => (
                <ParkingAreaBlock
                  key={area.key}
                  name={area.name || "Unnamed area"}
                  rows={slotsOf(area, areaIndex)}
                  posX={area.posX}
                  posY={area.posY}
                  headerProps={{
                    onPointerDown: startDrag(area),
                    onPointerMove: moveDrag,
                    onPointerUp: endDrag,
                    onPointerCancel: endDrag,
                    className: "cursor-move select-none touch-none bg-primary-soft rounded-t-md",
                    title: "Drag to move",
                  }}
                />
              ))}
              {areas.length === 0 && <p className="p-6 text-text-dim">Add a parking area to start drawing.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
