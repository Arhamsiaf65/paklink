"use client";

import { useMemo } from "react";
import { Empty } from "antd";
import { StatusTag } from "@/components/ui/status-tag";
import { useEventVehicles } from "@/hooks/use-event-vehicles";
import { formatTime } from "@/lib/dates";

const SHOWN = 6;

/** The last few cars through the gate, newest first, so security sees the desk is keeping up. */
export function RecentEntries({ eventId }: { eventId: string }) {
  const { data: vehicles = [] } = useEventVehicles(eventId);
  const recent = useMemo(
    () =>
      vehicles
        .filter((vehicle) => vehicle.entryTime !== null)
        .sort((a, b) => new Date(b.entryTime ?? 0).getTime() - new Date(a.entryTime ?? 0).getTime())
        .slice(0, SHOWN),
    [vehicles],
  );

  if (recent.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No cars have entered yet." className="!my-4" />;

  return (
    <ul className="divide-y divide-line">
      {recent.map((vehicle) => (
        <li key={vehicle.id} className="flex items-center gap-3 py-2">
          <span className="font-semibold text-primary-text">{vehicle.plateNumber}</span>
          <span className="flex-1 text-text-dim">{vehicle.slot?.label ?? "left"}</span>
          <span className="text-sm text-text-faint">{vehicle.entryTime ? formatTime(vehicle.entryTime) : ""}</span>
          <StatusTag status={vehicle.entryStatus} />
        </li>
      ))}
    </ul>
  );
}
