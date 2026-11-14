import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRightOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";

export interface Metric {
  key: string;
  icon: ReactNode;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Makes the whole cell a link to where the metric is acted on. */
  href?: string;
  /** Text of the link line at the bottom of the cell, e.g. "Review". */
  linkLabel?: string;
  /** Marks the cell with a small amber "Needs action" badge. */
  needsAction?: boolean;
}

interface MetricPanelProps {
  metrics: Metric[];
  className?: string;
}

/** Tailwind needs literal class names, so the desktop column count is looked up rather than built. */
const DESKTOP_COLUMNS: Record<number, string> = {
  2: "xl:grid-cols-2",
  3: "xl:grid-cols-3",
  4: "xl:grid-cols-4",
};

function MetricCellBody({ metric }: { metric: Metric }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-base text-primary-text" aria-hidden="true">
          {metric.icon}
        </span>
        {metric.needsAction && (
          <span className="tone-amber tone-tile inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold">
            <span className="tone-fill h-1.5 w-1.5 rounded-full" aria-hidden="true" />
            Needs action
          </span>
        )}
      </div>
      <p className="mt-3 text-sm font-medium text-text-dim">{metric.label}</p>
      <p className="mt-1.5 text-[32px] font-extrabold leading-none tracking-tight tabular-nums text-text">{metric.value}</p>
      {metric.hint && <p className="mt-2 text-sm text-text-dim">{metric.hint}</p>}
      {metric.href && (
        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary-text">
          {metric.linkLabel ?? "View"}
          <ArrowRightOutlined className="text-xs transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      )}
    </>
  );
}

/**
 * A row of headline numbers in one card, separated by hairlines: every metric has the same teal icon,
 * label, number and hint, so the dashboard reads as one consistent strip. Colour is reserved for
 * metrics that need action.
 */
export function MetricPanel({ metrics, className }: MetricPanelProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-line bg-line shadow-sm sm:grid-cols-2",
        DESKTOP_COLUMNS[metrics.length] ?? "xl:grid-cols-4",
        className,
      )}
    >
      {metrics.map((metric) =>
        metric.href ? (
          <Link key={metric.key} href={metric.href} className="group flex flex-col bg-card p-5 transition-colors hover:bg-paper">
            <MetricCellBody metric={metric} />
          </Link>
        ) : (
          <div key={metric.key} className="flex flex-col bg-card p-5">
            <MetricCellBody metric={metric} />
          </div>
        ),
      )}
    </div>
  );
}
