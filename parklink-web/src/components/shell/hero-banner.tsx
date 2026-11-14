import type { ReactNode } from "react";
import { Tag } from "antd";
import { cn } from "@/lib/utils";

interface HeroBannerProps {
  /** Small line above the title, e.g. "Good afternoon". */
  eyebrow?: ReactNode;
  /** Short status chip next to the eyebrow, e.g. "Active". */
  status?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Call-to-action buttons: one `type="primary"` pill and, optionally, a default (outlined) pill. */
  actions?: ReactNode;
  className?: string;
}

/** Soft mint welcome band at the top of a dashboard home page, matching the public site's call-to-action banner. */
export function HeroBanner({ eyebrow, status, title, subtitle, actions, className }: HeroBannerProps) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-[28px] bg-gradient-to-r from-banner-from to-banner-to px-6 py-8 md:px-10 md:py-10 text-banner-on",
        className,
      )}
    >
      <span className="banner-glow pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full" aria-hidden="true" />
      <svg
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[55%] text-brand-fill opacity-30 md:block"
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 160C60 40 200 -20 400 20" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M40 160C110 70 230 20 400 60" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      </svg>
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0">
          {(eyebrow || status) && (
            <p className="mb-2 flex items-center gap-2 text-[15px] text-banner-on-dim">
              {eyebrow}
              {status && (
                <>
                  <span aria-hidden="true">·</span>
                  <Tag color="success" className="!m-0 !border-0 !font-medium">
                    {status}
                  </Tag>
                </>
              )}
            </p>
          )}
          <h1 className="text-3xl md:text-[40px] font-extrabold leading-tight tracking-tight text-banner-on">{title}</h1>
          {subtitle && <p className="mt-3 text-[15px] text-banner-on-dim">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </section>
  );
}
