"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ConfigProvider, type ThemeConfig } from "antd";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

/** Short forms read as one block: tighter label and field spacing than the app-wide defaults. */
const AUTH_FORM_THEME: ThemeConfig = {
  components: {
    Form: { verticalLabelPadding: "0 0 6px", labelHeight: 22, itemMarginBottom: 18, labelColor: "var(--text)" },
  },
};

/** Sign-in, sign-up and password reset: one centred card on the brand's soft teal backdrop. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="marketing relative flex min-h-screen flex-col overflow-hidden bg-paper text-text">
      <div className="auth-backdrop pointer-events-none absolute inset-0" aria-hidden="true" />
      <svg
        className="pointer-events-none absolute -right-24 top-0 hidden h-full w-[48%] text-brand-fill opacity-20 md:block"
        viewBox="0 0 400 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M400 40C250 120 150 300 120 600" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M400 140C290 220 220 380 210 600" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      </svg>

      <header className="relative flex items-center justify-between px-5 py-5 md:px-8">
        <BrandLogo size={34} />
        <ThemeToggle />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[420px] rounded-[28px] bg-card p-7 shadow-lg sm:p-10">
          <ConfigProvider theme={AUTH_FORM_THEME}>{children}</ConfigProvider>
        </div>
      </main>

      <footer className="relative flex justify-center gap-4 pb-6 text-sm text-text-faint">
        <span>© {new Date().getFullYear()} PakLink</span>
        <Link href="/privacy" className="hover:!text-primary-text">
          Privacy
        </Link>
        <Link href="/terms" className="hover:!text-primary-text">
          Terms
        </Link>
      </footer>
    </div>
  );
}
