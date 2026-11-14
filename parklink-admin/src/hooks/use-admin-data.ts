"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  approveEvent,
  confirmCashOrder,
  fetchEvents,
  fetchOrders,
  fetchQueries,
  fetchUsers,
  resolveQuery,
} from "@/services/admin.service";

const KEYS = {
  users: ["admin", "users"],
  orders: ["admin", "orders"],
  queries: ["admin", "queries"],
  events: ["admin", "events"],
  overview: ["admin", "overview"],
} as const satisfies Record<string, QueryKey>;

export const usePlatformUsers = () => useQuery({ queryKey: KEYS.users, queryFn: fetchUsers });
export const usePlatformOrders = () => useQuery({ queryKey: KEYS.orders, queryFn: fetchOrders });
export const useSupportQueries = () => useQuery({ queryKey: KEYS.queries, queryFn: fetchQueries });
export const usePlatformEvents = () => useQuery({ queryKey: KEYS.events, queryFn: fetchEvents });

/** A review action refreshes its own list and the overview's "awaiting review" counts. */
function useReviewAction(action: (id: string) => Promise<void>, listKey: QueryKey, successText: string, failureText: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      notify.success(successText);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey }),
        queryClient.invalidateQueries({ queryKey: KEYS.overview }),
      ]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, failureText)),
  });
}

export const useConfirmCashOrder = () =>
  useReviewAction(confirmCashOrder, KEYS.orders, "Cash payment confirmed. Stickers issued.", "Failed to confirm cash payment.");
export const useResolveQuery = () => useReviewAction(resolveQuery, KEYS.queries, "Query marked as resolved.", "Failed to resolve the query.");
export const useApproveEvent = () => useReviewAction(approveEvent, KEYS.events, "Event approved.", "Failed to approve the event.");
