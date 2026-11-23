"use client";

import { Button, Dropdown, type MenuProps } from "antd";
import { ArrowLeftOutlined, CarOutlined, MoonOutlined, MoreOutlined, PhoneOutlined, StopOutlined, SunOutlined } from "@ant-design/icons";
import { useTheme } from "next-themes";
import { useIsMounted } from "@/hooks/use-is-mounted";
import { cn } from "@/lib/utils";

interface ChatHeaderProps {
  isOwner: boolean;
  plate?: string;
  isPeerOnline: boolean;
  /** Show the call button at all (the owner may have turned calls off). */
  callsAllowed: boolean;
  callDisabled: boolean;
  onBack: () => void;
  onCall: () => void;
  /** Owners can block the other person. */
  onBlock?: () => void;
}

/** Compact app bar: back, who you are talking to, one call button and a menu for the rest. */
export function ChatHeader({ isOwner, plate, isPeerOnline, callsAllowed, callDisabled, onBack, onCall, onBlock }: ChatHeaderProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const isMounted = useIsMounted();
  const isDark = isMounted && resolvedTheme === "dark";

  const menu: MenuProps = {
    items: [
      { key: "theme", icon: isDark ? <SunOutlined /> : <MoonOutlined />, label: isDark ? "Light mode" : "Dark mode", onClick: () => setTheme(isDark ? "light" : "dark") },
      ...(onBlock ? [{ key: "block", danger: true, icon: <StopOutlined />, label: "Block this person", onClick: onBlock }] : []),
    ],
  };

  return (
    <header className="nav-glass shrink-0 border-b border-line pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-2xl items-center gap-2 px-2 py-2 sm:px-4">
        <Button type="text" shape="circle" size="large" icon={<ArrowLeftOutlined />} onClick={onBack} aria-label="Go back" />
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xl text-primary-text" aria-hidden="true">
          <CarOutlined />
          <span className={cn("absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card", isPeerOnline ? "bg-green" : "bg-text-faint")} />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="m-0 truncate text-base font-semibold text-text">{plate ? plate : isOwner ? "Someone is contacting you" : "Vehicle owner"}</h1>
          <p className="m-0 truncate text-xs text-text-dim">
            {isPeerOnline ? "Online now" : "Anonymous chat"}
          </p>
        </div>
        {callsAllowed && (
          <Button type="primary" shape="circle" size="large" icon={<PhoneOutlined />} onClick={onCall} disabled={callDisabled} aria-label="Start audio call" />
        )}
        <Dropdown menu={menu} trigger={["click"]} placement="bottomRight">
          <Button type="text" shape="circle" size="large" icon={<MoreOutlined />} aria-label="More options" />
        </Dropdown>
      </div>
    </header>
  );
}
