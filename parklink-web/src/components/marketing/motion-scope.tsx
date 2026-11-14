"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/** Makes every framer-motion animation below it honour the visitor's reduced-motion setting. */
export function MotionScope({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
