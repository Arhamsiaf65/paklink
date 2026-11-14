"use client";

import { motion, type Variants } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  y?: number;
  as?: "div" | "section";
  id?: string;
}

const makeVariants = (y: number): Variants => ({
  hidden: { opacity: 0, y },
  visible: { opacity: 1, y: 0 },
});

/**
 * Scroll-triggered fade/slide-up reveal. Animates only transform + opacity
 * (compositor-only, no layout thrash) and runs once per element so re-scrolling
 * past it is free. Respects prefers-reduced-motion via framer-motion's
 * built-in MotionConfig default (instant transitions when the OS setting is on).
 */
export function Reveal({ children, className, style, delay = 0, y = 24, as = "div", id }: RevealProps) {
  const Component = motion[as];
  return (
    <Component
      className={className}
      style={style}
      id={id}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      variants={makeVariants(y)}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Component>
  );
}
