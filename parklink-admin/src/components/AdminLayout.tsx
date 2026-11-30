"use client";

import { useCallback, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  FilePdfOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { AppShell, type NavSection } from "@/components/shell";
import { ContentLoader } from "@/components/ui/content-loader";
import { NotificationBell } from "@/components/shell/notification-bell";
import { useReviewNotifications } from "@/hooks/use-review-notifications";
import { api } from "@/lib/api";
import { useAuthHydrated, useAuthStore } from "@/lib/store/useAuthStore";

const NAV_SECTIONS: NavSection[] = [
  { items: [{ href: "/", label: "Dashboard", icon: <DashboardOutlined /> }] },
  {
    title: "Management",
    items: [
      { href: "/users", label: "Users & Staff", icon: <TeamOutlined /> },
      { href: "/orders", label: "Sticker Orders", icon: <ShoppingOutlined /> },
      { href: "/events", label: "Events", icon: <CalendarOutlined /> },
      { href: "/reports", label: "Reports", icon: <FilePdfOutlined /> },
    ],
  },
  { title: "Support", items: [{ href: "/queries", label: "Support Queries", icon: <CustomerServiceOutlined /> }] },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, logout } = useAuthStore();
  const hydrated = useAuthHydrated();
  const router = useRouter();
  const isAdmin = isAuthenticated && user?.systemRole === "ADMIN";
  const notifications = useReviewNotifications(hydrated && isAdmin ? user?.id : undefined);

  useEffect(() => {
    // Before hydration the store always looks signed out; redirecting then logs admins out on reload.
    if (hydrated && !isAdmin) router.push("/login");
  }, [hydrated, isAdmin, router]);

  const handleLogout = useCallback(async () => {
    try {
      // Revokes the admin refresh-token cookie, not just the local session.
      await api.post("/admin-auth/logout");
    } catch (error) {
      console.error("Admin logout request failed", error);
    } finally {
      logout();
      router.push("/login");
    }
  }, [logout, router]);

  // The shell renders straight away; only the content area waits for the session, so nothing jumps once it is known.
  const signedIn = hydrated && isAdmin;

  return (
    <AppShell
      sections={NAV_SECTIONS}
      navLabel="Admin sections"
      user={{ name: user?.displayName || "Administrator", caption: "Platform administrator" }}
      onLogout={handleLogout}
      homeHref="/"
      headerActions={signedIn ? <NotificationBell {...notifications} emptyText="Nothing is waiting for review." /> : null}
    >
      {signedIn ? children : <ContentLoader />}
    </AppShell>
  );
}
