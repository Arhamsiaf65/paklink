import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionIntroProps {
  /** Small teal label with a leading line, e.g. "How it works". */
  eyebrow: string;
  /** Headline; wrap the accent part in `<span className="text-brand-accent">`. */
  title: ReactNode;
  subtitle?: ReactNode;
  align?: "left" | "center";
  className?: string;
}

/** Heading block shared by the home page sections, matching the "Powerful Features" block of the mock-up. */
export function SectionIntro({ eyebrow, title, subtitle, align = "left", className }: SectionIntroProps) {
  const isCentered = align === "center";
  return (
    <div className={cn("max-w-2xl", isCentered && "mx-auto text-center", className)}>
      <p className={cn("mb-5 flex items-center gap-3 text-lg font-semibold text-primary-text before:h-px before:w-7 before:bg-primary", isCentered && "justify-center after:h-px after:w-7 after:bg-primary")}>
        {eyebrow}
      </p>
      <h2 className="text-[36px] font-extrabold leading-[1.1] tracking-tight text-text md:text-[48px]">{title}</h2>
      {subtitle && <p className="mt-5 text-lg leading-relaxed text-text-dim">{subtitle}</p>}
    </div>
  );
}
