"use client";

import { useCallback, useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";
import type { NotificationItem } from "@/components/shell/notification-bell";
import { useAdminOverview } from "@/hooks/use-admin-overview";
import { NO_ACKNOWLEDGEMENTS, REVIEW_KINDS, reviewEntries, type ReviewCounts, type ReviewKind } from "@/lib/review-notifications";
import { useReviewNotificationStore } from "@/lib/store/useReviewNotificationStore";

const plural = (count: number, noun: string, pluralNoun = `${noun}s`) => `${count} ${count === 1 ? noun : pluralNoun}`;

/** Where each kind of work is handled; being on that page counts as having seen it. */
const KIND_PAGE: Record<ReviewKind, string> = { orders: "/orders", events: "/events", queries: "/queries" };

const KIND_TITLE: Record<ReviewKind, (count: number) => string> = {
  orders: (count) => `${plural(count, "cash order")} to confirm`,
  events: (count) => `${plural(count, "event")} awaiting approval`,
  queries: (count) => `${plural(count, "support query", "support queries")} open`,
};

const isOnPage = (pathname: string, page: string) => pathname === page || pathname.startsWith(`${page}/`);

/**
 * The admin bell: everything waiting for a platform admin's decision, with read, clear and
 * clear-all. `adminId` is undefined until a signed-in admin is confirmed.
 */
export function useReviewNotifications(adminId: string | undefined) {
  const pathname = usePathname();
  const { data } = useAdminOverview({ enabled: adminId !== undefined });
  const acknowledgements = useReviewNotificationStore((state) => (adminId ? state.byAdmin[adminId] : undefined)) ?? NO_ACKNOWLEDGEMENTS;
  const { markSeen, clear, syncToCounts } = useReviewNotificationStore.getState();

  const counts = useMemo<ReviewCounts | null>(() => {
    if (!data) return null;
    const { cashOrders, events, queries } = data.awaitingReview;
    return { orders: cashOrders, events, queries };
  }, [data]);

  const entries = useMemo(() => (counts ? reviewEntries(counts, acknowledgements) : []), [counts, acknowledgements]);

  // Work that gets done lowers the counts; what counts as already seen must fall with them.
  useEffect(() => {
    if (adminId && counts) syncToCounts(adminId, counts);
  }, [adminId, counts, syncToCounts]);

  // Looking at the page where an item is handled is reading it.
  useEffect(() => {
    if (!adminId || !counts) return;
    const viewing = REVIEW_KINDS.filter((kind) => isOnPage(pathname, KIND_PAGE[kind]) && counts[kind] > acknowledgements[kind].seen);
    if (viewing.length > 0) markSeen(adminId, viewing, counts);
  }, [adminId, counts, acknowledgements, pathname, markSeen]);

  const items = useMemo<NotificationItem[]>(
    () => entries.map(({ kind, count, read }) => ({ key: kind, title: KIND_TITLE[kind](count), href: KIND_PAGE[kind], read })),
    [entries],
  );

  const onOpenItem = useCallback(
    (item: NotificationItem) => {
      if (adminId && counts) markSeen(adminId, [item.key as ReviewKind], counts);
    },
    [adminId, counts, markSeen],
  );
  const onMarkAllRead = useCallback(() => {
    if (adminId && counts) markSeen(adminId, REVIEW_KINDS, counts);
  }, [adminId, counts, markSeen]);
  const onClearItem = useCallback(
    (item: NotificationItem) => {
      if (adminId && counts) clear(adminId, [item.key as ReviewKind], counts);
    },
    [adminId, counts, clear],
  );
  const onClearAll = useCallback(() => {
    if (adminId && counts) clear(adminId, REVIEW_KINDS, counts);
  }, [adminId, counts, clear]);

  return { items, onOpenItem, onMarkAllRead, onClearItem, onClearAll };
}
