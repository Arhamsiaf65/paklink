"use client";

import Link from "next/link";
import { Avatar, Button, Drawer } from "antd";
import { LogoutOutlined, RightOutlined } from "@ant-design/icons";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { initials } from "@/lib/utils";
import type { NavSection, ShellUser } from "./app-shell";

interface MobileMoreSheetProps {
  open: boolean;
  onClose: () => void;
  /** Sections without the items already on the tab bar. */
  sections: NavSection[];
  user: ShellUser;
  profileHref?: string;
  onLogout: () => void;
}

/** Bottom sheet behind the "More" tab: account card, the remaining destinations, theme and log out. */
export function MobileMoreSheet({ open, onClose, sections, user, profileHref, onLogout }: MobileMoreSheetProps) {
  return (
    <Drawer
      placement="bottom"
      open={open}
      onClose={onClose}
      size="auto"
      closable={false}
      title={<span className="mx-auto block h-1.5 w-10 rounded-full bg-text-faint/40" aria-hidden="true" />}
      className="mobile-sheet"
      styles={{ header: { justifyContent: "center", borderBottom: 0, paddingBottom: 0 }, body: { paddingTop: 8 } }}
      aria-label="More"
    >
      <div className="flex items-center gap-3 rounded-[20px] border border-line bg-gradient-to-br from-primary-soft to-card p-4">
        <Avatar size={48} className="!bg-primary !font-semibold shrink-0">
          {initials(user.name)}
        </Avatar>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-semibold text-text">{user.name}</p>
          <p className="truncate text-sm text-text-dim">{user.caption}</p>
        </div>
        <ThemeToggle />
      </div>

      {sections.map((section, index) => (
        <section key={section.title ?? index} className="mt-4">
          {section.title && <h2 className="mb-1 px-1 text-xs font-semibold uppercase tracking-wider text-text-dim">{section.title}</h2>}
          <ul className="overflow-hidden rounded-[16px] border border-line bg-card">
            {section.items.map((item) => (
              <li key={item.href} className="border-b border-line last:border-b-0">
                <Link href={item.href} onClick={onClose} className="flex min-h-[52px] items-center gap-3 px-4 text-base text-text active:bg-paper">
                  <span className="text-lg text-primary-text">{item.icon}</span>
                  <span className="flex-1">{item.label}</span>
                  <RightOutlined className="text-xs text-text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="mt-4 flex gap-2">
        {profileHref && (
          <Link href={profileHref} onClick={onClose} className="flex-1">
            <Button block size="large">
              Profile
            </Button>
          </Link>
        )}
        <Button block size="large" danger icon={<LogoutOutlined />} onClick={onLogout} className="flex-1">
          Log out
        </Button>
      </div>
    </Drawer>
  );
}
