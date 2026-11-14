"use client";

import "lenis/dist/lenis.css";
import type { ReactNode } from "react";
import { ReactLenis } from "lenis/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

/**
 * Interpolated page scrolling so scroll-linked motion follows a continuous
 * curve instead of discrete mouse-wheel steps. Touch keeps native momentum
 * scrolling (Lenis default) and reduced-motion users get plain native scroll.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return <>{children}</>;
  return (
    <ReactLenis root options={{ lerp: 0.09, anchors: true }}>
      {children}
    </ReactLenis>
  );
}
