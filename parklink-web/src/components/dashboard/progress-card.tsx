import type { ReactNode } from "react";
import { Progress } from "antd";
import { cn } from "@/lib/utils";
import { Panel, PanelActionLink, type PanelLink } from "./panel";

interface ProgressCardProps {
  title: string;
  icon?: ReactNode;
  /** The big number, e.g. "50%". */
  value: ReactNode;
  caption: string;
  /** 0–100. */
  percent: number;
  /** Amber when something is waiting, teal when the measure is good news. */
  emphasis?: "good" | "attention";
  action?: PanelLink;
  footnote?: ReactNode;
  className?: string;
}

/** One big figure with a caption, a link and a progress bar underneath. */
export function ProgressCard({ title, icon, value, caption, percent, emphasis = "good", action, footnote, className }: ProgressCardProps) {
  const isAttention = emphasis === "attention";
  return (
    <Panel title={title} icon={icon} tone={isAttention ? "amber" : "primary"} className={className}>
      <p className={cn("text-[44px] font-extrabold leading-none tracking-tight tabular-nums", isAttention ? "text-amber-text" : "text-primary-text")}>{value}</p>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-text-dim">{caption}</span>
        {action && <PanelActionLink {...action} />}
      </div>
      <Progress
        percent={percent}
        showInfo={false}
        strokeColor={isAttention ? "var(--amber)" : "var(--primary)"}
        railColor="var(--paper-dim)"
        className="!mb-0 !mt-3"
        aria-label={`${title}: ${Math.round(percent)}%`}
      />
      {footnote && <p className="mt-3 text-sm text-text-faint">{footnote}</p>}
    </Panel>
  );
}
