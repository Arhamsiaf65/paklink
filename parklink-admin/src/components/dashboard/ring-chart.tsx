import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Panel } from "./panel";
import { toneClass, type Tone } from "./tone";

export interface RingSegment {
  label: string;
  value: number;
  tone: Tone;
}

interface RingChartProps {
  title: string;
  icon: ReactNode;
  segments: RingSegment[];
  /** Shown in the middle; defaults to the total. */
  centerValue?: string | number;
  emptyText?: string;
  className?: string;
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// Leaves a small gap between segments so adjacent colours stay distinguishable.
const SEGMENT_GAP = 2;

/** A donut showing how a set of items splits up, with a legend. */
export function RingChart({ title, icon, segments, centerValue, emptyText = "Nothing yet today.", className }: RingChartProps) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const arcs = segments.reduce<{ segment: RingSegment; length: number; offset: number }[]>((placed, segment) => {
    if (total === 0 || segment.value === 0) return placed;
    const previous = placed.at(-1);
    const offset = previous ? previous.offset + previous.length : 0;
    return [...placed, { segment, length: (segment.value / total) * CIRCUMFERENCE, offset }];
  }, []);

  return (
    <Panel title={title} icon={icon} tone="green" className={className}>
      <div className="flex items-center gap-6">
        <div className="relative w-28 h-28 shrink-0">
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={segments.map((segment) => `${segment.label}: ${segment.value}`).join(", ")}
          >
            <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="10" className="stroke-line" />
            {arcs.map(({ segment, length, offset }) => (
              <circle
                key={segment.label}
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                strokeWidth="10"
                strokeDasharray={`${Math.max(length - SEGMENT_GAP, 0.5)} ${CIRCUMFERENCE}`}
                strokeDashoffset={-offset}
                className={cn("tone-stroke", toneClass(segment.tone))}
              />
            ))}
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-2xl font-semibold text-text">
            {centerValue ?? total}
          </span>
        </div>
        <ul className="flex-1 space-y-2 min-w-0">
          {segments.map((segment) => (
            <li key={segment.label} className={cn("flex items-center justify-between gap-3", toneClass(segment.tone))}>
              <span className="flex items-center gap-2 text-text-dim truncate">
                <span className="tone-fill w-2.5 h-2.5 rounded-full shrink-0" aria-hidden /> {segment.label}
              </span>
              <span className="font-semibold text-text">{segment.value}</span>
            </li>
          ))}
          {total === 0 && <li className="text-sm text-text-faint">{emptyText}</li>}
        </ul>
      </div>
    </Panel>
  );
}
