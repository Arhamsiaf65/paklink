"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { AntdProvider } from "@/providers/antd-provider";
import { createQueryClient } from "@/lib/query-client";

export function Providers({ children }: { children: ReactNode }) {
  // One client per browser session; created lazily so server renders never share it.
  const [queryClient] = useState(createQueryClient);

  return (
    <AntdProvider>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </AntdProvider>
  );
}
