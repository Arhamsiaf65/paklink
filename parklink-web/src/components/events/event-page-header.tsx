"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "antd";
import {
  AlertOutlined,
  CarOutlined,
  DashboardOutlined,
  LoginOutlined,
  AppstoreOutlined,
  SettingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shell";
import { StatusTag } from "@/components/ui/status-tag";
import { useEventDashboard } from "@/hooks/use-event-dashboard";

const SECTIONS = [
  { path: "", label: "Overview", icon: <DashboardOutlined /> },
  { path: "/vehicles", label: "Vehicles", icon: <CarOutlined /> },
  { path: "/gate", label: "Gate", icon: <LoginOutlined /> },
  { path: "/parking", label: "Parking", icon: <AppstoreOutlined /> },
  { path: "/incidents", label: "Incidents", icon: <AlertOutlined /> },
  { path: "/staff", label: "Staff", icon: <TeamOutlined /> },
  { path: "/settings", label: "Settings", icon: <SettingOutlined /> },
] as const;

interface EventPageHeaderProps {
  eventId: string;
  /** Page title; defaults to the event's name. */
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

/**
 * Breadcrumb, title and the section menu shared by every page of one event, so organisers
 * can move between overview, vehicles, gate, incidents, staff and settings in one click.
 */
export function EventPageHeader({ eventId, title, subtitle, actions }: EventPageHeaderProps) {
  const pathname = usePathname();
  const { data } = useEventDashboard(eventId);
  const basePath = `/dashboard/events/${eventId}`;
  const event = data?.event;
  const section = SECTIONS.find(({ path }) => path !== "" && pathname.startsWith(`${basePath}${path}`)) ?? SECTIONS[0];

  return (
    <>
      <PageHeader
        breadcrumb={[
          { title: "Events" },
          { title: "My events", href: "/dashboard/events" },
          ...(event ? [{ title: event.name, href: section.path ? basePath : undefined }] : []),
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
      <nav aria-label="Event sections" className="mb-4 lg:hidden">
        <ul className="scroll-chips -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {SECTIONS.map(({ path, label, icon }) => (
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
      <nav aria-label="Event sections" className="mb-6 hidden lg:block">
        <Menu
          mode="horizontal"
          selectedKeys={[section.path]}
          className="!bg-transparent !border-line"
          items={SECTIONS.map(({ path, label, icon }) => ({
            key: path,
            icon,
            label: <Link href={`${basePath}${path}`}>{label}</Link>,
          }))}
        />
      </nav>
    </>
  );
}
