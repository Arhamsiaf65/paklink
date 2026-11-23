import { QueryProvider } from "@/providers/query-provider";
import { AntdProvider } from "@/providers/antd-provider";
import { SessionKeepAlive } from "@/providers/session-keep-alive";

/**
 * Single composition root for all app-wide providers. New global providers
 * (theme, analytics, feature flags) should be added here, not in layout.tsx.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AntdProvider>
      <QueryProvider>
        <SessionKeepAlive />
        {children}
      </QueryProvider>
    </AntdProvider>
  );
}
