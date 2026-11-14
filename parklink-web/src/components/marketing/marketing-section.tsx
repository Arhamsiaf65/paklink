import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface MarketingSectionProps {
  id?: string;
  /** Small uppercase label above the title. */
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** "card" sits the section on the white surface to separate it from its neighbours. */
  tone?: "paper" | "card";
  align?: "left" | "center";
  children: ReactNode;
  className?: string;
}

/** One band of a marketing page: a heading block followed by its content, on a fixed-width grid. */
export function MarketingSection({ id, eyebrow, title, subtitle, tone = "paper", align = "center", children, className }: MarketingSectionProps) {
  return (
    <section id={id} className={cn("scroll-mt-20 py-16 md:py-24", tone === "card" ? "bg-card" : "bg-paper", className)}>
      <div className="mx-auto max-w-[1200px] px-4 md:px-6">
        <div className={cn("mb-10 md:mb-14 max-w-2xl", align === "center" && "mx-auto text-center")}>
          {eyebrow && <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary-text">{eyebrow}</p>}
          <h2 className="text-3xl md:text-[40px] font-bold leading-tight text-text">{title}</h2>
          {subtitle && <p className="mt-4 text-lg text-text-dim">{subtitle}</p>}
        </div>
        {children}
      </div>
    </section>
  );
}
