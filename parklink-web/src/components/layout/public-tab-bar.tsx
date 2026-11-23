"use client";

import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { CalendarOutlined, DollarOutlined, HomeOutlined, ScanOutlined, UserOutlined } from "@ant-design/icons";
import { MobileTabBar, type MobileTab } from "@/components/shell/mobile-tab-bar";
import { SCAN_HREF } from "@/components/scan/scan-button";
import { useAuthStore } from "@/store/use-auth-store";

/** Bottom tabs of the public website on phones: the main pages, a raised Scan button and the account entry. */
export function PublicTabBar() {
  const pathname = usePathname();
  const isAuthenticated = useAuthStore((state) => !!state.accessToken);

  const tabs = useMemo<MobileTab[]>(() => {
    const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
    const accountHref = isAuthenticated ? "/dashboard" : "/sign-in";
    return [
      { key: "home", label: "Home", icon: <HomeOutlined />, href: "/", active: isActive("/") },
      { key: "pricing", label: "Pricing", icon: <DollarOutlined />, href: "/pricing", active: isActive("/pricing") },
      { key: "scan", label: "Scan", icon: <ScanOutlined />, href: SCAN_HREF, emphasis: true },
      { key: "events", label: "Events", icon: <CalendarOutlined />, href: "/events", active: isActive("/events") },
      { key: "account", label: isAuthenticated ? "Dashboard" : "Sign in", icon: <UserOutlined />, href: accountHref, active: isActive(accountHref) },
    ];
  }, [pathname, isAuthenticated]);

  return <MobileTabBar tabs={tabs} label="Quick navigation" />;
}
