"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  approveEvent,
  confirmCashOrder,
  dispatchOrder,
  downloadReport,
  markOrderDelivered,
  markOrderPrinted,
  fetchEvents,
  fetchOrders,
  fetchBulkOrderStickers,
  fetchOrderStickers,
  type ReportType,
  markOrdersPrinted,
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
/** The stickers of several orders, for one combined print run. */
export const useBulkOrderStickers = (orderIds: string[]) =>
  useQuery({ queryKey: [...KEYS.orders, "bulk", [...orderIds].sort().join(",")], queryFn: () => fetchBulkOrderStickers(orderIds), enabled: orderIds.length > 0 });

export function useMarkOrdersPrinted() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markOrdersPrinted,
    onSuccess: ({ printed, skipped }) => {
      notify.success(`${printed} order${printed === 1 ? "" : "s"} marked as printed${skipped ? `; ${skipped} skipped (unpaid, cancelled or already printed)` : ""}.`);
      return queryClient.invalidateQueries({ queryKey: KEYS.orders });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to update the orders.")),
  });
}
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
/** Builds and downloads a PDF report. */
export const useDownloadReport = () =>
  useMutation({
    mutationFn: ({ type, from, to }: { type: ReportType; from?: string; to?: string }) => downloadReport(type, { from, to }),
    onSuccess: () => notify.success("Report downloaded."),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not build the report.")),
  });

export function useResolveQuery() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resolveQuery,
    onSuccess: () => {
      notify.success("Query resolved.");
      return Promise.all([queryClient.invalidateQueries({ queryKey: KEYS.queries }), queryClient.invalidateQueries({ queryKey: KEYS.overview })]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to resolve the query.")),
  });
}
export const useApproveEvent = () => useReviewAction(approveEvent, KEYS.events, "Event approved.", "Failed to approve the event.");
