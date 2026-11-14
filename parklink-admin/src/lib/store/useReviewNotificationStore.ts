import { create } from "zustand";
import { persist } from "zustand/middleware";
import { acknowledge, lowerToCounts, NO_ACKNOWLEDGEMENTS, type Acknowledgements, type ReviewCounts, type ReviewKind } from "@/lib/review-notifications";

interface ReviewNotificationState {
  /** What each admin has read or cleared, kept per admin so a shared browser never mixes them up. */
  byAdmin: Record<string, Acknowledgements>;
  markSeen: (adminId: string, kinds: readonly ReviewKind[], counts: ReviewCounts) => void;
  clear: (adminId: string, kinds: readonly ReviewKind[], counts: ReviewCounts) => void;
  /** Lowers what was acknowledged to the current counts after work gets done. */
  syncToCounts: (adminId: string, counts: ReviewCounts) => void;
}

export const useReviewNotificationStore = create<ReviewNotificationState>()(
  persist(
    (set) => {
      const update = (adminId: string, change: (current: Acknowledgements) => Acknowledgements) =>
        set((state) => ({ byAdmin: { ...state.byAdmin, [adminId]: change(state.byAdmin[adminId] ?? NO_ACKNOWLEDGEMENTS) } }));

      return {
        byAdmin: {},
        markSeen: (adminId, kinds, counts) => update(adminId, (current) => acknowledge(current, kinds, counts, false)),
        clear: (adminId, kinds, counts) => update(adminId, (current) => acknowledge(current, kinds, counts, true)),
        syncToCounts: (adminId, counts) => update(adminId, (current) => lowerToCounts(current, counts)),
      };
    },
    { name: "parklink-admin-notifications" },
  ),
);
