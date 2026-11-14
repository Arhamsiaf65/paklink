"use client";

import { useEffect, type ReactNode } from "react";
import { App, ConfigProvider } from "antd";
import { useTheme } from "next-themes";
import { darkTheme, lightTheme } from "@/theme/antd-theme";
import { registerNotificationApi } from "@/lib/notify";

/** Hands the themed toast API to `notify` so non-component code can use it. */
function NotificationBridge() {
  const { notification } = App.useApp();
  useEffect(() => {
    registerNotificationApi(notification);
    return () => registerNotificationApi(null);
  }, [notification]);
  return null;
}

/** Ant Design theme that follows the light/dark mode chosen through next-themes. */
export function AntdProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useTheme();

  return (
    <ConfigProvider theme={resolvedTheme === "dark" ? darkTheme : lightTheme} wave={{ disabled: true }}>
      {/* Toasts sit just below the 72px app header so they never cover its controls. */}
      <App notification={{ placement: "topRight", top: 20, maxCount: 3 }}>
        <NotificationBridge />
        {children}
      </App>
    </ConfigProvider>
  );
}
