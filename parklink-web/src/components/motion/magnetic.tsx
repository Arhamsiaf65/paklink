"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

interface MagneticProps {
  children: ReactNode;
  className?: string;
  /** Max travel toward the pointer, in px. Keep small — it should read as weight, not a toy. */
  strength?: number;
}

/**
 * Wraps any interactive element (Link, button) and pulls it slightly toward
 * the pointer. Transform-only; no-ops for coarse pointers and reduced motion.
 */
export function Magnetic({ children, className, strength = 10 }: MagneticProps) {
  const ref = useRef<HTMLSpanElement>(null);

  const isEnabled = () =>
    window.matchMedia("(pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const handlePointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    const element = ref.current;
    if (!element || !isEnabled()) return;
    const rect = element.getBoundingClientRect();
    const clamp = (value: number) => Math.max(-strength, Math.min(strength, value));
    const x = clamp((event.clientX - rect.left - rect.width / 2) * 0.35);
    const y = clamp((event.clientY - rect.top - rect.height / 2) * 0.35);
    element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const handlePointerLeave = () => {
    if (ref.current) ref.current.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <span
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`inline-block ${className ?? ""}`}
      style={{ transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)" }}
    >
      {children}
    </span>
  );
}
