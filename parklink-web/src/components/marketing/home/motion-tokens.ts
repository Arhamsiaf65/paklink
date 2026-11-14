import type { MotionValue } from "framer-motion";
import { useTransform } from "framer-motion";

/** Same curve as the production <Reveal> so old and new sections share one motion feel. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const DURATION = {
  fast: 0.35,
  base: 0.6,
  slow: 0.9,
} as const;

/** Fraction of a chapter's scroll distance spent leaving (and, for the next one, arriving). */
const HANDOFF = 0.2;
/** Opaque layers dissolve over a wider window, centred on the chapter boundary. */
const DISSOLVE = 0.5;

/**
 * Keyframes for chapter `index` of `total` on a 0→1 scroll progress:
 * [start arriving, settled, start leaving, gone]. The outgoing chapter finishes
 * leaving exactly at the boundary where the next starts arriving — a
 * sequential handoff, so two pieces of text never share the same space.
 */
function slotKeyframes(index: number, total: number) {
  const slot = 1 / total;
  const start = index * slot;
  const end = start + slot;
  const handoff = slot * HANDOFF;
  const isFirst = index === 0;
  const isLast = index === total - 1;
  return {
    input: [isFirst ? -1 : start, isFirst ? 0 : start + handoff, isLast ? 1 : end - handoff, isLast ? 2 : end],
    isFirst,
    isLast,
  };
}

/** 0 → 1 → 1 → 0 visibility for transparent layers (text, cards). */
export function useSlotVisibility(progress: MotionValue<number>, index: number, total: number): MotionValue<number> {
  const { input, isFirst, isLast } = slotKeyframes(index, total);
  return useTransform(progress, input, [isFirst ? 1 : 0, 1, 1, isLast ? 1 : 0]);
}

/** Direction-aware travel: arrives from below, leaves upward, so scrolling reads as forward motion. */
export function useSlotShift(progress: MotionValue<number>, index: number, total: number, distance: number): MotionValue<number> {
  const { input, isFirst, isLast } = slotKeyframes(index, total);
  return useTransform(progress, input, [isFirst ? 0 : distance, 0, 0, isLast ? 0 : -distance]);
}

/**
 * Opaque layers (photos, phone screens) shouldn't crossfade — two half-visible
 * images dim the frame. Each layer only fades IN over the one beneath it and
 * stays solid afterwards; later layers stack on top, so this works scrolling
 * in either direction.
 */
export function useSlotEntry(progress: MotionValue<number>, index: number, total: number): MotionValue<number> {
  const slot = 1 / total;
  const start = index * slot;
  const dissolve = slot * DISSOLVE;
  const isFirst = index === 0;
  return useTransform(progress, isFirst ? [-1, 0] : [start - dissolve / 2, start + dissolve / 2], [isFirst ? 1 : 0, 1]);
}

/**
 * App-style screen push for a phone mockup: the next screen slides in from
 * the right over the current one, which drifts left and dims underneath.
 * Opaque screens never blend, so text-heavy UIs stay legible mid-transition.
 */
export function useSlotPush(progress: MotionValue<number>, index: number, total: number) {
  const slot = 1 / total;
  const start = index * slot;
  const end = start + slot;
  const push = slot * DISSOLVE;
  const isFirst = index === 0;
  const isLast = index === total - 1;
  const input = [
    isFirst ? -1 : start - push / 2,
    isFirst ? 0 : start + push / 2,
    isLast ? 1 : end - push / 2,
    isLast ? 2 : end + push / 2,
  ];
  const x = useTransform(progress, input, [isFirst ? "0%" : "100%", "0%", "0%", isLast ? "0%" : "-28%"]);
  const shade = useTransform(progress, input, [0, 0, 0, isLast ? 0 : 0.45]);
  return { x, shade };
}
