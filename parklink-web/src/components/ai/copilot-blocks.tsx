import { Tag } from "antd";
import { SeverityTag, StatusTag } from "@/components/ui/status-tag";
import type { CopilotBlock } from "@/types/copilot";

/** A small bar chart in plain CSS: the bars share one scale, so a busy hour stands out. */
function HourlyBars({ title, buckets }: { title: string; buckets: { label: string; count: number }[] }) {
  const max = Math.max(...buckets.map((bucket) => bucket.count), 1);
  return (
    <div className="rounded-md border border-line bg-card p-3">
      <p className="mb-2 text-sm font-medium text-text">{title}</p>
      <div className="flex h-24 items-end gap-1" role="img" aria-label={`${title}: ${buckets.map((bucket) => `${bucket.label} ${bucket.count}`).join(", ")}`}>
        {buckets.map((bucket) => (
          <div key={bucket.label} className="flex flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] tabular-nums text-text-dim">{bucket.count > 0 ? bucket.count : ""}</span>
            <div className="w-full rounded-t-sm bg-primary" style={{ height: `${Math.max((bucket.count / max) * 100, bucket.count > 0 ? 6 : 2)}%`, opacity: bucket.count > 0 ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {buckets.map((bucket, index) => (
          <span key={bucket.label} className="flex-1 text-center text-[10px] text-text-faint">
            {buckets.length <= 8 || index % 2 === 0 ? bucket.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

const slotText = (slot: string | null) => (slot ? <span className="text-text-dim"> · {slot}</span> : null);

/** One rich piece of an answer, drawn from data the server prepared. */
export function CopilotBlockView({ block }: { block: CopilotBlock }) {
  switch (block.type) {
    case "stats":
      return (
        <div className="grid grid-cols-2 gap-2">
          {block.tiles.map((tile) => (
            <div key={tile.label} className="rounded-md border border-line bg-card px-3 py-2">
              <p className="text-2xl font-extrabold tabular-nums text-text">{tile.value}</p>
              <p className="text-sm font-medium text-text">{tile.label}</p>
              {tile.hint && <p className="text-xs text-text-dim">{tile.hint}</p>}
            </div>
          ))}
        </div>
      );
    case "hourly":
      return <HourlyBars title={block.title} buckets={block.buckets} />;
    case "incidents":
      return (
        <ul className="space-y-2">
          {block.items.map((incident) => (
            <li key={incident.id} className="rounded-md border border-line bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-primary-text">
                  {incident.plate}
                  {slotText(incident.slot)}
                </span>
                <span className="flex gap-1">
                  <SeverityTag severity={incident.severity} className="!m-0" />
                  <StatusTag status={incident.status} className="!m-0" />
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-text-dim">{incident.summary}</p>
              <p className="mt-1 text-xs text-text-faint">{incident.minutesAgo} min ago</p>
            </li>
          ))}
        </ul>
      );
    case "vehicles":
      return (
        <ul className="space-y-2">
          {block.items.map((car, index) => (
            <li key={`${car.plate}-${index}`} className="flex items-center justify-between gap-2 rounded-md border border-line bg-card px-3 py-2">
              <span className="font-semibold text-primary-text">
                {car.plate}
                {slotText(car.slot)}
              </span>
              <span className="flex items-center gap-2 text-xs text-text-dim">
                {car.enteredAt && <span>in {car.enteredAt}</span>}
                {car.exitedAt && <span>out {car.exitedAt}</span>}
                <StatusTag status={car.status} className="!m-0" />
              </span>
            </li>
          ))}
        </ul>
      );
    case "activity":
      return (
        <ul className="divide-y divide-line rounded-md border border-line bg-card">
          {block.items.map((entry, index) => (
            <li key={`${entry.plate}-${index}`} className="flex items-center gap-3 px-3 py-2">
              <span className="font-semibold text-primary-text">{entry.plate}</span>
              <span className="flex-1 text-sm text-text-dim">{entry.slot ?? ""}</span>
              <Tag color={entry.action === "entered" ? "success" : "default"} className="!m-0">
                {entry.action}
              </Tag>
              <span className="text-xs text-text-faint">{entry.at}</span>
            </li>
          ))}
        </ul>
      );
  }
}
