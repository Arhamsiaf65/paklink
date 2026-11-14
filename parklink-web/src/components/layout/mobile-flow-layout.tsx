"use client";

import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

interface MobileFlowLayoutProps {
  /** Short context line under the logo, e.g. "Anonymous issue reporting". */
  caption?: string;
  children: ReactNode;
  /** Wider content such as a chat. */
  width?: "narrow" | "wide";
  className?: string;
}

/**
 * Frame for pages strangers open from a QR scan on their phone: the brand, a context line,
 * and one focused card. No navigation, so there is nothing to get lost in.
 */
export function MobileFlowLayout({ caption, children, width = "narrow", className }: MobileFlowLayoutProps) {
  return (
    <div className="marketing min-h-screen bg-paper text-text">
      <header className="border-b border-line bg-card">
        <div className={cn("mx-auto flex items-center justify-between px-4 py-3", width === "narrow" ? "max-w-md" : "max-w-2xl")}>
          <div className="flex flex-col">
            <BrandLogo size={30} />
            {caption && <span className="mt-0.5 text-xs text-text-dim">{caption}</span>}
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className={cn("mx-auto px-4 py-6", width === "narrow" ? "max-w-md" : "max-w-2xl", className)}>{children}</main>
    </div>
  );
}
