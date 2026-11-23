"use client";

import { useSessionKeepAlive } from "@/hooks/use-session-keep-alive";

/** Mounts the session keep-alive once for the whole app. Renders nothing. */
export function SessionKeepAlive() {
  useSessionKeepAlive();
  return null;
}
