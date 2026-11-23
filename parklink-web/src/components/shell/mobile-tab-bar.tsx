"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface MobileTab {
  key: string;
  label: string;
  icon: ReactNode;
  /** Navigates when set; otherwise `onClick` runs (e.g. the "More" sheet). */
  href?: string;
  onClick?: () => void;
  active?: boolean;
  /** Raised round button in the middle of the bar for the one primary action (scan). */
  emphasis?: boolean;
}

interface MobileTabBarProps {
  tabs: MobileTab[];
  label: string;
}

const ITEM_CLASS = "relative flex h-full flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium leading-none transition-transform active:scale-95";

function TabContent({ tab }: { tab: MobileTab }) {
  if (tab.emphasis) {
    return (
      <>
        <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-2xl text-white shadow-lg ring-4 ring-[var(--card)]">{tab.icon}</span>
        <span className="text-primary-text">{tab.label}</span>
      </>
    );
  }
  return (
    <>
      <span
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full text-[22px] transition-colors",
          tab.active ? "bg-primary-soft text-primary-text" : "text-text-dim",
        )}
      >
        {tab.icon}
      </span>
      <span className={tab.active ? "font-semibold text-primary-text" : "text-text-dim"}>{tab.label}</span>
    </>
  );
}

/** Native-style bottom navigation: icon over label, a pill behind the current tab, clear of the home indicator. */
export function MobileTabBar({ tabs, label }: MobileTabBarProps) {
  return (
    <nav aria-label={label} className="mobile-tab-bar nav-glass fixed inset-x-0 bottom-0 z-30 border-t border-line lg:hidden">
      <ul className="flex h-[var(--tabbar-height)] items-stretch px-1">
        {tabs.map((tab) => (
          <li key={tab.key} className="flex flex-1">
            {tab.href ? (
              <Link href={tab.href} aria-current={tab.active ? "page" : undefined} className={ITEM_CLASS}>
                <TabContent tab={tab} />
              </Link>
            ) : (
              <button type="button" onClick={tab.onClick} className={ITEM_CLASS}>
                <TabContent tab={tab} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
