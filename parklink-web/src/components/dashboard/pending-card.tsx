import { ClockCircleOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { Panel, PanelActionLink, type PanelLink } from "./panel";
import { toneClass, type Tone } from "./tone";

export interface PendingSegment {
  label: string;
  value: number;
  tone: Tone;
}

interface PendingCardProps {
  title: string;
  caption: string;
  segments: PendingSegment[];
  action: PanelLink;
  className?: string;
}

/** A big "waiting" number with a bar showing what it is made of. */
export function PendingCard({ title, caption, segments, action, className }: PendingCardProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <Panel title={title} icon={<ClockCircleOutlined />} tone="amber" className={className}>
      <p className="text-5xl font-semibold tone-text">{total}</p>
      <div className="flex items-center justify-between gap-3 mt-1">
        <p className="text-text-dim">{caption}</p>
        <PanelActionLink {...action} />
      </div>
      <div
        className="flex h-2 mt-5 rounded-full overflow-hidden bg-line"
        role="img"
        aria-label={segments.map((segment) => `${segment.value} ${segment.label}`).join(", ")}
      >
        {segments.map((segment) =>
          total > 0 && segment.value > 0 ? (
            <div
              key={segment.label}
              className={cn("tone-fill", toneClass(segment.tone))}
              style={{ width: `${(segment.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-sm text-text-dim">
        {segments.map((segment) => (
          <li key={segment.label} className={cn("flex items-center gap-1.5", toneClass(segment.tone))}>
            <span className="tone-fill w-2 h-2 rounded-full" aria-hidden="true" /> {segment.value} {segment.label}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
