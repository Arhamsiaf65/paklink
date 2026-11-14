import type { ReactNode } from "react";
import Link from "next/link";
import { Empty } from "antd";
import { CalendarOutlined, CustomerServiceOutlined, HistoryOutlined, ShoppingOutlined, UserAddOutlined, WarningOutlined } from "@ant-design/icons";
import { dayKey, formatDayHeading, formatTime } from "@/lib/dates";
import type { ActivityItem, ActivityKind } from "@/services/overview.service";
import { Panel } from "./panel";

/** Where each kind of activity is handled, and the icon that marks it. */
const KIND_STYLE: Record<ActivityKind, { icon: ReactNode; href: string }> = {
  ORDER_PLACED: { icon: <ShoppingOutlined />, href: "/orders" },
  DRIVER_JOINED: { icon: <UserAddOutlined />, href: "/users" },
  EVENT_CREATED: { icon: <CalendarOutlined />, href: "/events" },
  QUERY_RECEIVED: { icon: <CustomerServiceOutlined />, href: "/queries" },
  INCIDENT_REPORTED: { icon: <WarningOutlined />, href: "/events" },
};

/** "10:24 am" for today, "Yesterday" or a short date for anything older. */
function whenLabel(at: string): string {
  return dayKey(at) === dayKey(new Date()) ? formatTime(at) : formatDayHeading(at);
}

interface ActivityTimelineProps {
  items: ActivityItem[];
  /** How many of the newest entries to show. */
  limit?: number;
  className?: string;
}

/** The latest orders, sign-ups, events, queries and incidents in one timeline, newest first. */
export function ActivityTimeline({ items, limit = 6, className }: ActivityTimelineProps) {
  return (
    <Panel title="Recent activity" icon={<HistoryOutlined />} bodyPadding={0} className={className}>
      {items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing has happened yet." className="!my-10" />
      ) : (
        <ol className="relative px-5 py-3">
          {/* The rail behind the icons that ties the entries into one timeline. */}
          <span className="absolute bottom-6 left-[38px] top-6 w-px bg-line" aria-hidden="true" />
          {items.slice(0, limit).map((item) => {
            const style = KIND_STYLE[item.kind];
            return (
              <li key={item.id}>
                <Link href={style.href} className="group relative flex items-center gap-3 rounded-md py-2.5 transition-colors hover:bg-paper">
                  <span
                    className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-card text-base text-primary-text"
                    aria-hidden="true"
                  >
                    {style.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-text">{item.title}</span>
                    <span className="block truncate text-sm text-text-dim">{item.detail}</span>
                  </span>
                  <time dateTime={item.at} className="shrink-0 text-xs text-text-faint">
                    {whenLabel(item.at)}
                  </time>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
