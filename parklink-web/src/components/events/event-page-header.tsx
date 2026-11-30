"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "antd";
import {
  AlertOutlined,
  CarOutlined,
  DashboardOutlined,
  LoginOutlined,
  AppstoreOutlined,
  LogoutOutlined,
  SettingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell";
import { StatusTag } from "@/components/ui/status-tag";
import { useEventAccess } from "@/hooks/use-event-access";
import { useEventDashboard } from "@/hooks/use-event-dashboard";
import { allowedSections, eventBasePath, sectionOfPath, type EventSectionKey } from "@/lib/event-sections";

const SECTION_ICONS: Record<EventSectionKey, ReactNode> = {
  overview: <DashboardOutlined />,
  vehicles: <CarOutlined />,
  gate: <LoginOutlined />,
  exit: <LogoutOutlined />,
  parking: <AppstoreOutlined />,
  incidents: <AlertOutlined />,
  staff: <TeamOutlined />,
  settings: <SettingOutlined />,
};

interface EventPageHeaderProps {
  eventId: string;
  /** Page title; defaults to the event's name. */
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

/**
 * Breadcrumb, title and the section menu shared by every page of one event. The menu lists only the screens the
 * person's role allows: organisers see everything, a gatekeeper the gate, a security guard exit and incidents.
 */
export function EventPageHeader({ eventId, title, subtitle, actions }: EventPageHeaderProps) {
  const pathname = usePathname();
  const { data } = useEventDashboard(eventId);
  const { data: access } = useEventAccess(eventId);
  const basePath = eventBasePath(eventId);
  const event = data?.event;
  const section = sectionOfPath(eventId, pathname) ?? { key: "overview", path: "", label: "Overview" };
  // Until the role is known the menu stays empty rather than flashing screens the person cannot open.
  const sections = useMemo(
    () => (access ? allowedSections(access).map(({ key, path, label }) => ({ key, path, label, icon: SECTION_ICONS[key] })) : []),
    [access],
  );
  const showsOverview = sections.some(({ key }) => key === "overview");

  return (
    <>
      <PageHeader
        breadcrumb={[
          { title: "Events" },
          { title: showsOverview ? "My events" : "My duties", href: showsOverview ? "/dashboard/events" : "/dashboard/duties" },
          ...(event ? [{ title: event.name, href: section.path && showsOverview ? basePath : undefined }] : []),
          ...(section.path ? [{ title: section.label }] : []),
        ]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {title ?? event?.name ?? "Event"}
            {!title && event && <StatusTag status={event.status} className="!m-0 !text-sm" />}
          </span>
        }
        subtitle={subtitle}
        actions={actions}
        className="!mb-4"
      />
      {/* Phones: a swipeable row of pills (like app tabs) instead of a menu that folds into "...". */}
      {sections.length > 1 && (
      <nav aria-label="Event sections" className="mb-4 lg:hidden">
        <ul className="scroll-chips -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {sections.map(({ path, label, icon }) => (
            <li key={path} className="shrink-0">
              <Link
                href={`${basePath}${path}`}
                aria-current={path === section.path ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                  path === section.path ? "border-primary bg-primary text-white" : "border-line bg-card text-text",
                )}
              >
                {icon}
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      )}
      {sections.length > 1 && (
      <nav aria-label="Event sections" className="mb-6 hidden lg:block">
        <Menu
          mode="horizontal"
          selectedKeys={[section.path]}
          className="!bg-transparent !border-line"
          items={sections.map(({ path, label, icon }) => ({
            key: path,
            icon,
            label: <Link href={`${basePath}${path}`}>{label}</Link>,
          }))}
        />
      </nav>
      )}
    </>
  );
}
