import { notification as staticNotification } from "antd";
import type { NotificationInstance } from "antd/es/notification/interface";

/**
 * The one way the app reports the outcome of something ("Saved", "Could not load ..."):
 * a toast in the top-right corner, identical on every page. Forms and pages never show
 * their own success or error banners, which would push the layout around.
 *
 * Ant Design's themed notification API only exists inside its <App> component, so
 * AntdProvider registers it here once mounted. Hooks, services and the query client can
 * then raise toasts without being React components. The unthemed static API covers the
 * brief moment before registration.
 */
let themedNotification: NotificationInstance | null = null;

export function registerNotificationApi(api: NotificationInstance | null) {
  themedNotification = api;
}

type ToastKind = "success" | "error" | "info" | "warning";

const TOAST_SECONDS: Record<ToastKind, number> = {
  success: 3,
  info: 4,
  warning: 5,
  // Errors stay a little longer: people usually need to read and act on them.
  error: 6,
};

function toast(kind: ToastKind, content: string) {
  const api = themedNotification ?? staticNotification;
  api[kind]({
    // Keyed by text, so the same failure reported twice replaces itself instead of stacking.
    key: `${kind}:${content}`,
    title: content,
    duration: TOAST_SECONDS[kind],
    showProgress: true,
    pauseOnHover: true,
  });
}

export const notify = {
  success: (content: string) => toast("success", content),
  error: (content: string) => toast("error", content),
  info: (content: string) => toast("info", content),
  warning: (content: string) => toast("warning", content),
};
