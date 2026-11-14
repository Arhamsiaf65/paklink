"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, Drawer, Grid } from "antd";
import { ArrowRightOutlined, CloseOutlined, MenuOutlined, ScanOutlined, UserOutlined } from "@ant-design/icons";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ScanButton, SCAN_HREF } from "@/components/scan/scan-button";
import { LinkButton } from "@/components/ui/link-button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { PUBLIC_NAV_ITEMS } from "@/constants/links";
import { useGetStartedHref } from "@/hooks/use-get-started-href";
import { useScrolled } from "@/hooks/use-scrolled";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/use-auth-store";

interface NavbarProps {
  /** id of the page's main content; renders a "Skip to main content" link for keyboard users. */
  skipToId?: string;
  /** Float transparently over the page's hero instead of sitting in a bar (home page). */
  overlay?: boolean;
}

/** Header of the public website: logo, centred links, theme switch, Sign In and Get Started. */
export function Navbar({ skipToId, overlay = false }: NavbarProps) {
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((state) => !!state.accessToken);
  const getStartedHref = useGetStartedHref();
  const isScrolled = useScrolled();
  const screens = Grid.useBreakpoint();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isCompact = screens.md === false;

  const accountActions = isAuthenticated ? (
    <LinkButton href="/dashboard" type="primary" icon={<UserOutlined />}>
      Dashboard
    </LinkButton>
  ) : (
    <>
      <LinkButton href="/sign-in">Sign In</LinkButton>
      <LinkButton href={getStartedHref} type="primary" icon={<ArrowRightOutlined />} iconPlacement="end">
        Get Started
      </LinkButton>
    </>
  );

  return (
    // Fixed so it follows the visitor down the page as a floating pill; it is see-through over the home hero until scrolled.
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-2 md:px-6">
      {skipToId && (
        <a
          href={`#${skipToId}`}
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
        >
          Skip to main content
        </a>
      )}
      <nav
        aria-label="Main"
        className={cn(
          "pointer-events-auto mx-auto flex h-[66px] max-w-[1248px] items-center gap-6 border px-5 transition-all duration-300 md:px-8 min-[1296px]:px-12",
          // Plain at the top of the page; it rounds into a floating glass pill as soon as the visitor scrolls.
          isScrolled ? "nav-glass rounded-[33px] border-line shadow-lg" : "rounded-none border-transparent",
        )}
      >
        <BrandLogo size={36} />
        {!isCompact && (
          <ul className="flex flex-1 items-center justify-center gap-2 lg:gap-6">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "rounded-full px-3 py-2 text-sm font-medium text-text transition-colors hover:text-primary-text",
                    pathname === item.href && "text-primary-text",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className={cn("flex items-center gap-2", isCompact && "ml-auto")}>
          <ScanButton />
          <ThemeToggle />
          {!isCompact && accountActions}
          {isCompact && (
            <Button
              type="text"
              size="large"
              icon={<MenuOutlined />}
              aria-label="Open menu"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen(true)}
            />
          )}
        </div>
      </nav>

      {/* Drawers render in a portal outside `.marketing`, so the scope class is passed along. */}
      <Drawer
        placement="right"
        open={isCompact && isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        size={300}
        rootClassName="marketing"
        closeIcon={<CloseOutlined aria-label="Close menu" />}
        title={<BrandLogo size={30} />}
      >
        <LinkButton
          href={SCAN_HREF}
          type="primary"
          block
          icon={<ScanOutlined />}
          onClick={() => setIsMenuOpen(false)}
          className="!mb-4"
        >
          Scan a sticker
        </LinkButton>
        <ul className="space-y-1">
          {PUBLIC_NAV_ITEMS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setIsMenuOpen(false)}
                className="block rounded-md px-3 py-3 text-base font-medium text-text hover:bg-paper-dim"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 [&_.ant-btn]:w-full">{accountActions}</div>
      </Drawer>
    </header>
  );
}
