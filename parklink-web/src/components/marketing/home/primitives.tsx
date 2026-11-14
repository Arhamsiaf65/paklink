"use client";

import type { ReactNode } from "react";
import { motion, useTransform, type MotionValue, type Variants } from "framer-motion";
import { DURATION, EASE_OUT } from "./motion-tokens";

type Corner = "tl" | "tr" | "bl" | "br";

const CORNER_CLASS: Record<Corner, string> = {
  tl: "top-0 left-0 border-t-[3px] border-l-[3px] rounded-tl-md",
  tr: "top-0 right-0 border-t-[3px] border-r-[3px] rounded-tr-md",
  bl: "bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-md",
  br: "bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-md",
};

const CORNER_DIRECTION: Record<Corner, [number, number]> = {
  tl: [-1, -1],
  tr: [1, -1],
  bl: [-1, 1],
  br: [1, 1],
};

const CORNERS: Corner[] = ["tl", "tr", "bl", "br"];
const SPREAD_PX = 18;

function ScrollLinkedCorner({ corner, lock, size }: { corner: Corner; lock: MotionValue<number>; size: number }) {
  const [dx, dy] = CORNER_DIRECTION[corner];
  const x = useTransform(lock, [0, 1], [dx * SPREAD_PX, 0]);
  const y = useTransform(lock, [0, 1], [dy * SPREAD_PX, 0]);
  return (
    <motion.span
      aria-hidden
      style={{ x, y, opacity: lock, width: size, height: size }}
      className={`absolute border-amber pointer-events-none z-30 ${CORNER_CLASS[corner]}`}
    />
  );
}

function InViewCorner({ corner, size, delay }: { corner: Corner; size: number; delay: number }) {
  const [dx, dy] = CORNER_DIRECTION[corner];
  return (
    <motion.span
      aria-hidden
      initial={{ x: dx * SPREAD_PX, y: dy * SPREAD_PX, opacity: 0 }}
      whileInView={{ x: 0, y: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: DURATION.base, delay, ease: EASE_OUT }}
      style={{ width: size, height: size }}
      className={`absolute border-amber pointer-events-none z-30 ${CORNER_CLASS[corner]}`}
    />
  );
}

interface ViewfinderFrameProps {
  children: ReactNode;
  className?: string;
  /** Scroll-driven 0→1 lock. When omitted the brackets lock on once, when scrolled into view. */
  lock?: MotionValue<number>;
  cornerSize?: number;
  /** Gap between content edge and the brackets, in px. */
  inset?: number;
  delay?: number;
}

/**
 * The PakLink scan-bracket motif as a motion element: amber corners start
 * spread out and converge on the content, like a camera locking onto a tag.
 * It is the recurring thread that ties the lower sections to the product.
 */
export function ViewfinderFrame({ children, className, lock, cornerSize = 26, inset = -10, delay = 0 }: ViewfinderFrameProps) {
  return (
    <div className={`relative ${className ?? ""}`}>
      {children}
      <div aria-hidden className="absolute pointer-events-none" style={{ inset }}>
        {CORNERS.map((corner) =>
          lock ? (
            <ScrollLinkedCorner key={corner} corner={corner} lock={lock} size={cornerSize} />
          ) : (
            <InViewCorner key={corner} corner={corner} size={cornerSize} delay={delay} />
          )
        )}
      </div>
    </div>
  );
}

const MOTION_HEADINGS = { h2: motion.h2, h3: motion.h3, p: motion.p } as const;

interface MaskedHeadlineProps {
  /** Lines of the headline. Wrap a phrase in `*asterisks*` to set it in amber. */
  lines: string[];
  as?: keyof typeof MOTION_HEADINGS;
  className?: string;
  delay?: number;
  /** Surface the headline sits on; picks an amber that keeps 3:1 contrast on it. */
  surface?: Surface;
}

type Surface = "paper" | "ink";

const EMPHASIS_CLASS: Record<Surface, string> = {
  paper: "text-amber-display",
  ink: "text-amber-on-ink-display",
};

/**
 * Headline that rises line-by-line from behind a mask — reads as being set
 * in type rather than faded in. One shared typographic entrance for every
 * section heading in the preview, so headlines feel like one voice.
 */
const headlineLine: Variants = {
  hidden: { y: "105%" },
  visible: (custom: { delay: number }) => ({
    y: "0%",
    transition: { duration: DURATION.slow, delay: custom.delay, ease: EASE_OUT },
  }),
};

export function MaskedHeadline({ lines, as = "h2", className, delay = 0, surface = "paper" }: MaskedHeadlineProps) {
  const MotionTag = MOTION_HEADINGS[as];
  // The viewport trigger lives on the unclipped heading: an IntersectionObserver
  // on the masked lines themselves would never fire, because overflow:hidden clips them out of view.
  return (
    <MotionTag className={className} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
      {lines.map((line, lineIndex) => (
        <span key={lineIndex} className="block overflow-hidden pb-[0.1em] -mb-[0.1em]">
          <motion.span className="block" variants={headlineLine} custom={{ delay: delay + lineIndex * 0.09 }}>
            {renderEmphasis(line, EMPHASIS_CLASS[surface])}
          </motion.span>
        </span>
      ))}
    </MotionTag>
  );
}

function renderEmphasis(line: string, emphasisClass: string): ReactNode {
  const parts = line.split(/(\*[^*]+\*)/g).filter(Boolean);
  return parts.map((part, i) =>
    part.startsWith("*") && part.endsWith("*") ? (
      <span key={i} className={emphasisClass}>{part.slice(1, -1)}</span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={`eyebrow ${className ?? ""}`}>
      <span className="dot" />
      {children}
    </span>
  );
}
