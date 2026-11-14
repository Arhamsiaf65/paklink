"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DEMO_PLATES } from "@/constants/site";

/**
 * The DOM-layer "HUD" card overlaid on the 3D scene: cycles through demo
 * plates, sweeps a scan line, and flips to a matched/identified state.
 * This is the page's signature element — it dramatizes the plate-lookup
 * flow that is PakLink's actual differentiator.
 */
export function ScanHudCard() {
  const [index, setIndex] = useState(0);
  const [identified, setIdentified] = useState(false);

  useEffect(() => {
    setIdentified(false);
    const identifyTimer = setTimeout(() => setIdentified(true), 1450);
    const nextTimer = setTimeout(() => {
      setIndex((i) => (i + 1) % DEMO_PLATES.length);
    }, 2900);
    return () => {
      clearTimeout(identifyTimer);
      clearTimeout(nextTimer);
    };
  }, [index]);

  return (
    <div className="relative overflow-hidden rounded-md border border-border bg-card p-7">
      <div className="mb-4 flex justify-between font-mono text-[11px] tracking-wide text-ink-dim">
        <span>COMSATS SAHIWAL · MAIN GATE</span>
        <span>LIVE</span>
      </div>

      <div className="relative mb-5 overflow-hidden rounded border border-border bg-[#0E0E10] px-5 py-7 text-center">
        <span className="absolute left-0 top-0 h-0.5 w-full animate-scan bg-gradient-to-r from-transparent via-gold-bright to-transparent shadow-[0_0_12px_2px_#E0B768]" />
        <AnimatePresence mode="wait">
          <motion.span
            key={DEMO_PLATES[index]}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={
              "font-mono text-[28px] tracking-[0.12em] transition-colors duration-300 " +
              (identified ? "text-gold-bright" : "text-ink-dim")
            }
          >
            {DEMO_PLATES[index]}
          </motion.span>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between font-mono text-xs">
        <span className="flex items-center gap-1.5 text-ink-dim">
          <span className="h-[7px] w-[7px] animate-pulse-slow rounded-full bg-gold" />
          Lookup status
        </span>
        <span className={identified ? "text-gold-bright" : "text-ink-dim"}>
          {identified ? "match found" : "scanning…"}
        </span>
      </div>

      <div className="mt-4 flex justify-between border-t border-border pt-4 text-[13px] text-ink-dim">
        <span>Owner match found</span>
        <b className="font-medium text-ink">Anonymous call ready →</b>
      </div>
    </div>
  );
}
