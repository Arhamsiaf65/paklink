"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Empty, Popover, Tooltip } from "antd";
import { BellOutlined, CheckOutlined, CloseOutlined, DeleteOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";

export interface NotificationItem {
  key: string;
  title: string;
  description?: string;
  /** Short "when" label, e.g. "5 min ago". */
  time?: string;
  href: string;
  read: boolean;
}

interface NotificationBellProps {
  items: NotificationItem[];
  emptyText?: string;
  /** The user opened a notification (it is navigating to `href`). */
  onOpenItem: (item: NotificationItem) => void;
  onMarkAllRead: () => void;
  onClearItem: (item: NotificationItem) => void;
  onClearAll: () => void;
}

/** Header bell with an unread count; opens the list of notifications with read and clear actions. */
export function NotificationBell({ items, emptyText = "You're all caught up.", onOpenItem, onMarkAllRead, onClearItem, onClearAll }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const unreadCount = items.filter((item) => !item.read).length;
  const label = unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications";

  const title = (
    <div className="flex items-center justify-between gap-3">
      <span>Notifications</span>
      {items.length > 0 && (
        <span className="flex items-center gap-1">
          <Tooltip title="Mark all as read">
            <Button type="text" size="small" shape="circle" icon={<CheckOutlined />} disabled={unreadCount === 0} onClick={onMarkAllRead} aria-label="Mark all as read" />
          </Tooltip>
          <Tooltip title="Clear all">
            <Button type="text" size="small" shape="circle" icon={<DeleteOutlined />} onClick={onClearAll} aria-label="Clear all" />
          </Tooltip>
        </span>
      )}
    </div>
  );

  const content = (
    <div className="w-[360px] max-w-[80vw]">
      {items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} className="!my-4" />
      ) : (
        <ul className="-mx-1 max-h-[60vh] overflow-y-auto">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-1 rounded-md hover:bg-paper transition-colors">
              <Link
                href={item.href}
                onClick={() => {
                  setOpen(false);
                  onOpenItem(item);
                }}
                className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5"
              >
                <span className={cn("h-2 w-2 shrink-0 rounded-full", item.read ? "bg-transparent" : "bg-primary")} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate", item.read ? "text-text-dim" : "font-semibold text-text")}>
                    {!item.read && <span className="sr-only">Unread: </span>}
                    {item.title}
                  </span>
                  {item.description && <span className="block text-sm text-text-dim truncate">{item.description}</span>}
                  {item.time && <span className="block text-xs text-text-faint">{item.time}</span>}
                </span>
              </Link>
              {/* To the left: above the button it would cover the header's mark-all and clear-all icons. */}
              <Tooltip title="Clear" placement="left">
                <Button
                  type="text"
                  size="small"
                  shape="circle"
                  icon={<CloseOutlined />}
                  onClick={() => onClearItem(item)}
                  aria-label={`Clear notification: ${item.title}`}
                  className="!mr-2 shrink-0 !text-text-faint"
                />
              </Tooltip>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <Popover content={content} title={title} trigger="click" placement="bottomRight" open={open} onOpenChange={(next) => setOpen(next)}>
      <Badge count={unreadCount} size="small" offset={[-6, 6]}>
        <Button type="text" shape="circle" size="large" aria-label={label} icon={<BellOutlined />} />
      </Badge>
    </Popover>
  );
}
