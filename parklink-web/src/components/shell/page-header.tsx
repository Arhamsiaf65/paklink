import type { ReactNode } from "react";
import Link from "next/link";
import { Breadcrumb } from "antd";
import { HomeOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";

export interface Crumb {
  title: string;
  href?: string;
}

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Trail after the home icon, e.g. [{ title: "Vehicles" }]. */
  breadcrumb?: Crumb[];
  homeHref?: string;
  /** Buttons aligned to the right of the title. */
  actions?: ReactNode;
  className?: string;
}

/** Breadcrumb, page title and one-line description that open every app page. */
export function PageHeader({ title, subtitle, breadcrumb, homeHref = "/dashboard", actions, className }: PageHeaderProps) {
  return (
    <header className={cn("mb-4 lg:mb-6", className)}>
      {breadcrumb && (
        <Breadcrumb
          className="mb-3 !hidden lg:!block"
          items={[
            {
              title: (
                <Link
                  href={homeHref}
                  aria-label="Dashboard home"
                  className="!inline-flex !h-8 !w-8 items-center justify-center rounded-full !bg-primary-soft !text-primary-text"
                >
                  <HomeOutlined />
                </Link>
              ),
            },
            ...breadcrumb.map((crumb) => ({
              title: crumb.href ? <Link href={crumb.href}>{crumb.title}</Link> : crumb.title,
            })),
          ]}
        />
      )}
      <div className="flex flex-wrap items-end justify-between gap-3 lg:gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-[32px] font-semibold leading-tight text-text">{title}</h1>
          {subtitle && <p className="mt-1 text-[15px] lg:mt-1.5 lg:text-base text-text-dim">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
