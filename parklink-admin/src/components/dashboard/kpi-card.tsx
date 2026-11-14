import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { toneClass, type Tone } from "./tone";

interface KpiCardProps {
  icon: ReactNode;
  /** Soft tint of the icon tile; each headline number gets its own so the row is easy to scan. */
  tone?: Tone;
  value: ReactNode;
  label: string;
  hint?: ReactNode;
  className?: string;
}

/** A headline number on its own card: soft icon tile on the left, value, label and a short hint. */
export function KpiCard({ icon, tone = "primary", value, label, hint, className }: KpiCardProps) {
  return (
    <div className={cn("flex h-full items-center gap-4 rounded-lg border border-line bg-card p-5 shadow-sm", toneClass(tone), className)}>
      <span className="tone-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] text-2xl" aria-hidden="true">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[28px] font-extrabold leading-none tracking-tight tabular-nums text-text">{value}</p>
        <p className="mt-1.5 font-medium text-text">{label}</p>
        {hint && <p className="truncate text-sm text-text-dim">{hint}</p>}
      </div>
    </div>
  );
}
