"use client";

import { useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Card, Skeleton } from "antd";
import {
  CalendarOutlined,
  ScheduleOutlined,
  CarOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  GlobalOutlined,
  HistoryOutlined,
  QrcodeOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { AppShell, type NavSection } from "@/components/shell";
import { ScanButton } from "@/components/scan/scan-button";
import { NotificationBell, type NotificationItem } from "@/components/shell/notification-bell";
import { useAuthStore } from "@/store/use-auth-store";
import { useLogout } from "@/hooks/use-logout";
import { useMyDuties } from "@/hooks/use-event-access";
import { isStaffPath } from "@/lib/event-sections";
import {
  useClearAllNotifications,
  useClearNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/use-notifications";
import { formatTimeAgo } from "@/lib/dates";
import type { OwnerNotification } from "@/services/notification.service";

const NAV_SECTIONS: NavSection[] = [
  { items: [{ href: "/dashboard", label: "Dashboard", icon: <DashboardOutlined /> }] },
  {
    title: "Protection",
    items: [
      { href: "/dashboard/assets", label: "My vehicles", icon: <CarOutlined /> },
      { href: "/dashboard/stickers", label: "My stickers", icon: <QrcodeOutlined /> },
      { href: "/dashboard/contacts", label: "Contacts", icon: <TeamOutlined /> },
      { href: "/dashboard/activity", label: "Activity log", icon: <HistoryOutlined /> },
    ],
  },
  { title: "Events", items: [{ href: "/dashboard/events", label: "My events", icon: <CalendarOutlined /> }] },
  {
    title: "Shop",
    items: [
      { href: "/dashboard/orders", label: "My orders", icon: <ShoppingOutlined /> },
      { href: "/pricing", label: "Buy stickers", icon: <ShoppingCartOutlined /> },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/dashboard/profile", label: "Profile", icon: <UserOutlined /> },
      { href: "/dashboard/support", label: "Support", icon: <CustomerServiceOutlined /> },
    ],
  },
  { title: "Website", items: [{ href: "/", label: "Visit website", icon: <GlobalOutlined /> }] },
];

const DUTIES_ITEM = { href: "/dashboard/duties", label: "My duties", icon: <ScheduleOutlined /> };

/** Drivers who also work at someone's event: their full dashboard, plus their duties next to their own events. */
const NAV_SECTIONS_WITH_DUTIES: NavSection[] = NAV_SECTIONS.map((section) =>
  section.title === "Events" ? { ...section, items: [...section.items, DUTIES_ITEM] } : section,
);

/** Staff-only accounts (a gatekeeper or guard created by an organiser): their duties and their account, nothing else. */
const STAFF_NAV_SECTIONS: NavSection[] = [
  { items: [DUTIES_ITEM] },
  {
    title: "Account",
    items: [
      { href: "/dashboard/profile", label: "Profile", icon: <UserOutlined /> },
      { href: "/dashboard/support", label: "Support", icon: <CustomerServiceOutlined /> },
    ],
  },
];

/** The four places a driver goes most; the rest is behind "More" on phones. */
const MOBILE_TAB_HREFS = ["/dashboard", "/dashboard/assets", "/dashboard/events", "/dashboard/activity"];
const STAFF_MOBILE_TAB_HREFS = ["/dashboard/duties", "/dashboard/profile"];

function notificationTitle(notification: OwnerNotification): string {
  if (notification.kind === "EVENT_INCIDENT") return "An issue was reported with your vehicle";
  return notification.active ? "Someone is waiting for your reply" : "Someone contacted you about your vehicle";
}

/** Pure: how one of the owner's notifications reads in the bell. */
function toBellItem(notification: OwnerNotification): NotificationItem {
  const details = [notification.vehicle, notification.preview].filter(Boolean).join(" · ");
  return {
    key: notification.id,
    title: notificationTitle(notification),
    description: details || "Anonymous message",
    time: formatTimeAgo(notification.lastActivityAt),
    href: notification.chatPath,
    read: notification.read,
  };
}

/** The bell's items and actions for the signed-in driver. */
function useDriverNotificationBell() {
  const { data } = useNotifications();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllRead } = useMarkAllNotificationsRead();
  const { mutate: clear } = useClearNotification();
  const { mutate: clearAll } = useClearAllNotifications();

  const items = useMemo(() => (data ?? []).map(toBellItem), [data]);
  const onOpenItem = useCallback(
    (item: NotificationItem) => {
      if (!item.read) markRead(item.key);
    },
    [markRead],
  );
  const onMarkAllRead = useCallback(() => markAllRead(), [markAllRead]);
  const onClearItem = useCallback((item: NotificationItem) => clear(item.key), [clear]);
  const onClearAll = useCallback(() => clearAll(), [clearAll]);

  return { items, onOpenItem, onMarkAllRead, onClearItem, onClearAll };
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();
  const notificationBell = useDriverNotificationBell();
  const pathname = usePathname();
  const router = useRouter();
  const { data: myDuties, isLoading: dutiesLoading } = useMyDuties();

  const staffOnly = Boolean(myDuties?.staffOnly);
  const dutyEventIds = useMemo(() => (myDuties?.duties ?? []).map((duty) => duty.event.id), [myDuties]);
  const outsideStaffArea = staffOnly && !isStaffPath(pathname, dutyEventIds);

  useEffect(() => {
    // A staff-only account never sees the driver dashboard: anything outside its duties goes back to them.
    if (outsideStaffArea) router.replace("/dashboard/duties");
  }, [outsideStaffArea, router]);

  const sections = staffOnly ? STAFF_NAV_SECTIONS : dutyEventIds.length > 0 ? NAV_SECTIONS_WITH_DUTIES : NAV_SECTIONS;
  // Until we know whether this is a staff-only account, show neither its menu nor a driver page it may not use.
  const waiting = dutiesLoading || outsideStaffArea;

  return (
    <AppShell
      sections={waiting ? [] : sections}
      navLabel="Dashboard sections"
      user={{ name: user?.displayName || "Member", caption: user?.userName ? `@${user.userName}` : "Member" }}
      profileHref="/dashboard/profile"
      onLogout={logout}
      homeHref={staffOnly ? "/dashboard/duties" : "/dashboard"}
      mobileTabHrefs={staffOnly ? STAFF_MOBILE_TAB_HREFS : MOBILE_TAB_HREFS}
      headerActions={
        <>
          <ScanButton />
          <NotificationBell {...notificationBell} emptyText="No notifications." />
        </>
      }
    >
      {waiting ? (
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      ) : (
        children
      )}
    </AppShell>
  );
}
