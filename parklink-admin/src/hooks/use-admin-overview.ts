"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchAdminOverview } from "@/services/overview.service";

// Orders and approvals arrive all day, so the overview keeps itself current.
const OVERVIEW_REFRESH_MS = 30_000;

/** `enabled` lets the layout wait until a signed-in admin is confirmed before calling the API. */
export function useAdminOverview({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: fetchAdminOverview,
    refetchInterval: OVERVIEW_REFRESH_MS,
    enabled,
  });
}
