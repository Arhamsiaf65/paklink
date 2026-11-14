"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  /** Max rotation in degrees. Keep small (6-10) so it reads as a subtle 3D lift, not a gimmick. */
  maxTilt?: number;
}

/**
 * Pointer-driven 3D tilt, CSS transforms only (no WebGL/three.js) — cheap on
 * every device. No-ops for touch/coarse pointers (fine-pointer check) and for
 * prefers-reduced-motion, so it never fights mobile scrolling or accessibility
 * settings. Glare highlight follows the pointer for the glassy look.
 */
export function TiltCard({ children, className, maxTilt = 8 }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!enabled.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-py * maxTilt).toFixed(2)}deg) rotateY(${(px * maxTilt).toFixed(2)}deg) translateZ(0)`;
    ref.current.style.setProperty("--glare-x", `${(px + 0.5) * 100}%`);
    ref.current.style.setProperty("--glare-y", `${(py + 0.5) * 100}%`);
  };

  const handlePointerLeave = () => {
    if (!ref.current) return;
    ref.current.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0)";
  };

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`tilt-card ${className ?? ""}`}
      style={{ transition: "transform 0.25s ease-out", transformStyle: "preserve-3d", willChange: "transform" }}
    >
      {children}
    </div>
  );
}
