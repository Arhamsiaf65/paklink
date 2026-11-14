"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  clearAllNotifications,
  clearNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type OwnerNotification,
} from "@/services/notification.service";

const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;
// A scan can arrive at any moment, so the bell keeps itself fresh.
const NOTIFICATIONS_REFRESH_MS = 20_000;

/** The owner's notifications, newest first. Always refetched on mount, so returning from a chat shows it as read. */
export function useNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: fetchNotifications,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: NOTIFICATIONS_REFRESH_MS,
  });
}

type ListChange = (notifications: OwnerNotification[]) => OwnerNotification[];

/**
 * Shared shape of every bell action: apply the change to the cached list at once so the bell
 * responds instantly, put the old list back and say so if the server refuses, then resync.
 */
function optimisticListChange<TVariables>(queryClient: QueryClient, change: (variables: TVariables) => ListChange, failureMessage: string) {
  return {
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const previous = queryClient.getQueryData<OwnerNotification[]>(NOTIFICATIONS_QUERY_KEY);
      queryClient.setQueryData<OwnerNotification[]>(NOTIFICATIONS_QUERY_KEY, (current) => (current ? change(variables)(current) : current));
      return { previous };
    },
    onError: (error: unknown, _variables: TVariables, context: { previous?: OwnerNotification[] } | undefined) => {
      queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context?.previous);
      notify.error(getApiErrorMessage(error, failureMessage));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  };
}

const markRead = (notification: OwnerNotification): OwnerNotification => ({ ...notification, read: true });

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    ...optimisticListChange<string>(
      queryClient,
      (id) => (list) => list.map((notification) => (notification.id === id ? markRead(notification) : notification)),
      "Could not mark the notification as read.",
    ),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    ...optimisticListChange<void>(queryClient, () => (list) => list.map(markRead), "Could not mark notifications as read."),
  });
}

export function useClearNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearNotification,
    ...optimisticListChange<string>(
      queryClient,
      (id) => (list) => list.filter((notification) => notification.id !== id),
      "Could not clear the notification.",
    ),
  });
}

export function useClearAllNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: clearAllNotifications,
    ...optimisticListChange<void>(queryClient, () => () => [], "Could not clear notifications."),
  });
}
