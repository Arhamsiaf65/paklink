"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  approveEvent,
  confirmCashOrder,
  dispatchOrder,
  markOrderDelivered,
  markOrderPrinted,
  fetchEvents,
  fetchOrders,
  fetchOrderStickers,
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
/** The printable stickers of one order. */
export const useOrderStickers = (orderId: string) =>
  useQuery({ queryKey: [...KEYS.orders, orderId, "stickers"], queryFn: () => fetchOrderStickers(orderId) });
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
  useReviewAction(confirmCashOrder, KEYS.orders, "Cash payment confirmed.", "Failed to confirm cash payment.");
export const useMarkOrderPrinted = () => useReviewAction(markOrderPrinted, KEYS.orders, "Marked as printed.", "Failed to update the order.");
export const useMarkOrderDelivered = () => useReviewAction(markOrderDelivered, KEYS.orders, "Marked as delivered.", "Failed to update the order.");
/** Dispatching also texts the customer their tracking number. */
export function useDispatchOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dispatchOrder,
    onSuccess: () => {
      notify.success("Dispatched. The customer has been sent the tracking number.");
      return queryClient.invalidateQueries({ queryKey: KEYS.orders });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to dispatch the order.")),
  });
}
export const useResolveQuery = () => useReviewAction(resolveQuery, KEYS.queries, "Query marked as resolved.", "Failed to resolve the query.");
export const useApproveEvent = () => useReviewAction(approveEvent, KEYS.events, "Event approved.", "Failed to approve the event.");
