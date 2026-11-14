/**
 * The admin bell lists what is waiting for a platform admin's decision. Each kind is a count
 * (e.g. "3 cash orders to confirm"), not a set of separate notifications, so "read" and
 * "cleared" are remembered as the count the admin had acknowledged:
 *   - unread  = the count has grown since the admin last looked
 *   - cleared = hidden until the count grows past what was cleared
 */
export type ReviewKind = "orders" | "events" | "queries";

export type ReviewCounts = Record<ReviewKind, number>;

export interface Acknowledgement {
  /** The count the admin had seen. */
  seen: number;
  /** The count the admin had cleared. */
  cleared: number;
}

export type Acknowledgements = Record<ReviewKind, Acknowledgement>;

export const REVIEW_KINDS: readonly ReviewKind[] = ["orders", "events", "queries"];

export const NO_ACKNOWLEDGEMENTS: Acknowledgements = {
  orders: { seen: 0, cleared: 0 },
  events: { seen: 0, cleared: 0 },
  queries: { seen: 0, cleared: 0 },
};

export interface ReviewEntry {
  kind: ReviewKind;
  count: number;
  read: boolean;
}

/** Pure: the kinds that should appear in the bell, with whether the admin has already seen them. */
export function reviewEntries(counts: ReviewCounts, acknowledgements: Acknowledgements): ReviewEntry[] {
  return REVIEW_KINDS.filter((kind) => counts[kind] > acknowledgements[kind].cleared).map((kind) => ({
    kind,
    count: counts[kind],
    read: counts[kind] <= acknowledgements[kind].seen,
  }));
}

/**
 * Pure: when work gets done the count falls, and the remembered numbers must fall with it.
 * Otherwise the next order after a quiet spell would count as "already seen".
 */
export function lowerToCounts(acknowledgements: Acknowledgements, counts: ReviewCounts): Acknowledgements {
  const lowered = { ...acknowledgements };
  for (const kind of REVIEW_KINDS) {
    const { seen, cleared } = acknowledgements[kind];
    lowered[kind] = { seen: Math.min(seen, counts[kind]), cleared: Math.min(cleared, counts[kind]) };
  }
  return lowered;
}

/** Pure: records the current count of each given kind as seen (and, with `alsoClear`, cleared). */
export function acknowledge(acknowledgements: Acknowledgements, kinds: readonly ReviewKind[], counts: ReviewCounts, alsoClear: boolean): Acknowledgements {
  const updated = { ...acknowledgements };
  for (const kind of kinds) {
    updated[kind] = { seen: counts[kind], cleared: alsoClear ? counts[kind] : acknowledgements[kind].cleared };
  }
  return updated;
}
