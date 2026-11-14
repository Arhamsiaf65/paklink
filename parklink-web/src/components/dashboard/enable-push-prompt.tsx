"use client";

import { Alert, Button } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { usePushPromptStore } from "@/store/use-push-prompt-store";

/**
 * Invites the owner to turn on browser notifications. Shown only while push is available
 * but off on this browser, and never again once closed (the Profile page keeps the switch).
 */
export function EnablePushPrompt({ className }: { className?: string }) {
  const { status, loading, enable } = usePushNotifications();
  const dismissed = usePushPromptStore((state) => state.dismissed);
  const dismiss = usePushPromptStore((state) => state.dismiss);

  if (status !== "off" || dismissed) return null;

  return (
    <Alert
      className={className}
      type="info"
      showIcon
      icon={<BellOutlined />}
      title="Never miss someone at your vehicle"
      description="Turn on notifications to be alerted on this device the moment someone scans your sticker or messages you, even when PakLink is closed."
      action={
        <Button type="primary" loading={loading} onClick={enable}>
          Turn on
        </Button>
      }
      closable={{ onClose: dismiss, "aria-label": "Dismiss" }}
    />
  );
}
