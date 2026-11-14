"use client";

import { Button, Tooltip } from "antd";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { useTheme } from "next-themes";
import { useIsMounted } from "@/hooks/use-is-mounted";

/** Switches between light and dark mode. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known in the browser; render a neutral icon until then to avoid a hydration mismatch.
  const isMounted = useIsMounted();
  const isDark = isMounted && resolvedTheme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <Tooltip title={label}>
      <Button
        type="text"
        shape="circle"
        size="large"
        aria-label={label}
        icon={isDark ? <SunOutlined /> : <MoonOutlined />}
        onClick={() => setTheme(isDark ? "light" : "dark")}
      />
    </Tooltip>
  );
}
