"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Button, Dropdown, Grid, Layout, Menu, Tooltip, type MenuProps } from "antd";
import { AppstoreOutlined, ArrowLeftOutlined, DownOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from "@ant-design/icons";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { MobileMoreSheet } from "./mobile-more-sheet";
import { MobileTabBar, type MobileTab } from "./mobile-tab-bar";
import { firstName, formatLongDate } from "@/lib/dates";
import { initials } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

export interface NavSection {
  /** Small uppercase heading above the group; omit for the top group. */
  title?: string;
  items: NavItem[];
}

export interface ShellUser {
  name: string;
  /** Second line under the name, e.g. the role or @username. */
  caption: string;
}

interface AppShellProps {
  sections: NavSection[];
  user: ShellUser;
  onLogout: () => void;
  /** Accessible name of the sidebar navigation landmark. */
  navLabel?: string;
  /** Where the user's name in the header and sidebar leads. */
  profileHref?: string;
  /** Extra header controls shown before the user menu (e.g. a notification bell). */
  headerActions?: ReactNode;
  homeHref?: string;
  /** Destinations pinned to the bottom tab bar on phones (4 or fewer); everything else sits behind "More". */
  mobileTabHrefs?: string[];
  children: ReactNode;
}

const SIDER_WIDTH = 264;

/** Short tab caption: "My vehicles" reads "Vehicles" under an icon. */
const tabLabel = (label: string) => label.replace(/^My (.)/, (_, first: string) => first.toUpperCase());

/** The nav item whose href is the longest prefix of the current path. */
function activeHref(sections: NavSection[], pathname: string): string | undefined {
  return sections
    .flatMap((section) => section.items)
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

function toMenuItems(sections: NavSection[], onNavigate?: () => void): MenuProps["items"] {
  return sections.flatMap<NonNullable<MenuProps["items"]>[number]>((section) => {
    const children = section.items.map((item) => ({
      key: item.href,
      icon: item.icon,
      label: (
        <Link href={item.href} onClick={onNavigate}>
          {item.label}
        </Link>
      ),
    }));
    // Untitled sections (the top "Dashboard" link) sit directly in the menu without a heading.
    return section.title ? [{ type: "group" as const, key: section.title, label: section.title, children }] : children;
  });
}

/**
 * Authenticated application frame: sidebar navigation grouped into sections, a header
 * with greeting, theme switch and user menu, and the page content on the tinted canvas.
 * On small screens the sidebar becomes a drawer.
 */
export function AppShell({
  sections,
  user,
  onLogout,
  navLabel = "Main sections",
  profileHref,
  headerActions,
  homeHref = "/",
  mobileTabHrefs = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const screens = Grid.useBreakpoint();
  // Until breakpoints are measured (first client render) assume desktop, which matches the server markup.
  const isMobile = screens.lg === false;
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const selectedKeys = useMemo(() => {
    const href = activeHref(sections, pathname);
    return href ? [href] : [];
  }, [sections, pathname]);

  const allItems = useMemo(() => sections.flatMap((section) => section.items), [sections]);
  const activeItem = allItems.find((item) => item.href === selectedKeys[0]);
  // A page below a tab (an event inside "My events") gets a back arrow instead of the logo, as in a native app.
  const isNestedPage = isMobile && !allItems.some((item) => item.href === pathname);

  const mobileTabs = useMemo<MobileTab[]>(() => {
    const pinned = mobileTabHrefs.flatMap((href) => allItems.filter((item) => item.href === href));
    const tabs: MobileTab[] = pinned.map((item) => ({
      key: item.href,
      label: tabLabel(item.label),
      icon: item.icon,
      href: item.href,
      active: selectedKeys[0] === item.href,
    }));
    const moreIsActive = !!selectedKeys[0] && !mobileTabHrefs.includes(selectedKeys[0]);
    return [...tabs, { key: "more", label: "More", icon: <AppstoreOutlined />, onClick: () => setDrawerOpen(true), active: moreIsActive }];
  }, [allItems, mobileTabHrefs, selectedKeys]);

  const moreSections = useMemo(
    () => sections.map((section) => ({ ...section, items: section.items.filter((item) => !mobileTabHrefs.includes(item.href)) })).filter((section) => section.items.length > 0),
    [sections, mobileTabHrefs],
  );

  const userMenu: MenuProps = {
    items: [
      ...(profileHref ? [{ key: "profile", label: <Link href={profileHref}>Profile</Link> }] : []),
      { key: "logout", label: "Log out", icon: <LogoutOutlined />, danger: true, onClick: onLogout },
    ],
  };

  const navigation = (compact: boolean, onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className={compact ? "flex justify-center py-6" : "px-7 pt-7 pb-5"}>
        <BrandLogo href={homeHref} size={compact ? 32 : 36} markOnly={compact} />
      </div>
      <nav aria-label={navLabel} className="flex-1 overflow-y-auto pb-4">
        <Menu
          mode="inline"
          inlineCollapsed={compact}
          selectedKeys={selectedKeys}
          items={toMenuItems(sections, onNavigate)}
          className="paklink-side-menu"
        />
      </nav>
      {!compact && (
        <div className="m-4 mt-0 flex items-center gap-3 rounded-[20px] border border-line bg-gradient-to-br from-primary-soft to-card px-4 py-3">
          <Avatar size={44} className="!bg-primary !font-semibold shrink-0">
            {initials(user.name)}
          </Avatar>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-semibold text-text truncate">{user.name}</p>
            <p className="text-sm text-text-dim truncate">{user.caption}</p>
          </div>
          <Tooltip title="Log out">
            <Button type="text" shape="circle" aria-label="Logout" icon={<LogoutOutlined />} onClick={onLogout} />
          </Tooltip>
        </div>
      )}
    </div>
  );

  return (
    <Layout className="min-h-screen">
      {isMobile ? (
        <MobileMoreSheet
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          sections={moreSections}
          user={user}
          profileHref={profileHref}
          onLogout={onLogout}
        />
      ) : (
        <Layout.Sider
          width={SIDER_WIDTH}
          collapsedWidth={80}
          collapsed={collapsed}
          trigger={null}
          className="!sticky top-0 h-screen border-r border-line"
        >
          {navigation(collapsed)}
        </Layout.Sider>
      )}

      <Layout>
        <Layout.Header className="nav-glass app-bar sticky top-0 z-20 flex items-center gap-3 border-b border-line !px-3 lg:gap-4 lg:!px-6">
          {isMobile ? (
            isNestedPage ? (
              <Button type="text" size="large" shape="circle" aria-label="Back" icon={<ArrowLeftOutlined />} onClick={() => router.back()} />
            ) : (
              <BrandLogo href={homeHref} size={30} markOnly />
            )
          ) : (
            <Button
              type="text"
              size="large"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed((value) => !value)}
            />
          )}
          <div className="min-w-0 flex-1 leading-tight">
            {isMobile ? (
              <p className="truncate text-lg font-semibold text-text">{activeItem?.label ?? "PakLink"}</p>
            ) : (
              <>
                <p className="font-bold text-text truncate">
                  Hello, <span className="text-brand-accent">{firstName(user.name)}</span>
                </p>
                <p className="hidden sm:block text-sm text-text-dim truncate">{formatLongDate()}</p>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 md:gap-2">
            {!isMobile && <ThemeToggle />}
            {headerActions}
            {isMobile ? (
              <button type="button" aria-label="Account and more" onClick={() => setDrawerOpen(true)} className="rounded-full">
                <Avatar size={36} className="!bg-primary !text-[13px] !font-semibold">
                  {initials(user.name)}
                </Avatar>
              </button>
            ) : (
              <Dropdown menu={userMenu} trigger={["click"]} placement="bottomRight">
                <button
                  type="button"
                  aria-label="Account menu"
                  className="ml-1 flex items-center gap-2.5 rounded-full border border-line bg-card py-1 pl-1 pr-3 transition-colors hover:border-primary hover:bg-primary-soft"
                >
                  <Avatar size={36} className="!bg-primary !text-[13px] !font-semibold">
                    {initials(user.name)}
                  </Avatar>
                  <span className="hidden md:block text-left leading-tight">
                    <span className="block text-sm font-semibold text-text max-w-[160px] truncate">{user.name}</span>
                    <span className="block text-xs text-text-dim max-w-[160px] truncate">{user.caption}</span>
                  </span>
                  <DownOutlined className="text-xs text-text-dim" />
                </button>
              </Dropdown>
            )}
          </div>
        </Layout.Header>

        <Layout.Content className="app-content px-4 py-5 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </Layout.Content>
        {isMobile && <MobileTabBar tabs={mobileTabs} label={navLabel} />}
      </Layout>
    </Layout>
  );
}
