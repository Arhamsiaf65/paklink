"use client";

import type { ReactNode } from "react";
import { ArrowRightOutlined } from "@ant-design/icons";
import { LinkButton } from "@/components/ui/link-button";
import { useGetStartedHref } from "@/hooks/use-get-started-href";

interface CtaBannerProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Overrides the default "Get Started" destination. */
  href?: string;
  label?: string;
}

/** Soft mint call-to-action band that closes the public pages. */
export function CtaBanner({
  title = "Ready to experience a smarter way to connect?",
  subtitle = "Join thousands of drivers using PakLink today.",
  href,
  label = "Get Started",
}: CtaBannerProps) {
  const getStartedHref = useGetStartedHref();

  return (
    <section className="bg-paper pb-12 md:pb-16">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-r from-banner-from to-banner-to px-8 py-10 md:px-12 md:py-12">
          <svg className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[55%] text-brand-fill opacity-30 md:block" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 160C60 40 200 -20 400 20" fill="none" stroke="currentColor" strokeWidth="1" />
          </svg>
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="max-w-[480px] text-3xl font-bold leading-tight text-banner-on md:text-[34px]">{title}</h2>
              <p className="mt-3 text-lg text-banner-on-dim">{subtitle}</p>
            </div>
            <LinkButton href={href ?? getStartedHref} type="primary" size="large" icon={<ArrowRightOutlined />} iconPlacement="end" className="!h-14 !px-9 !text-base">
              {label}
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}
