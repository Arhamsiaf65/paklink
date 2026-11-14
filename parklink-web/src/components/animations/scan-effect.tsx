"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ScanEffectProps {
  className?: string;
  isScanning?: boolean;
}

export function ScanEffect({ className, isScanning = true }: ScanEffectProps) {
  return (
    <div className={cn("relative w-64 h-64 border-2 border-zinc-200/20 dark:border-zinc-800/50 rounded-3xl overflow-hidden", className)}>
      {/* Corner tracking markers */}
      <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-yellow-400 rounded-tl-3xl" />
      <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-yellow-400 rounded-tr-3xl" />
      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-yellow-400 rounded-bl-3xl" />
      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-yellow-400 rounded-br-3xl" />

      {/* Scanning Line */}
      {isScanning && (
        <motion.div
          initial={{ top: "0%", opacity: 0 }}
          animate={{ top: ["0%", "100%", "0%"], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 right-0 h-[2px] bg-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.8)]"
        />
      )}

      {/* Glow overlay */}
      <div className="absolute inset-0 bg-blue-500/5 dark:bg-blue-500/10 mix-blend-screen pointer-events-none" />
    </div>
  );
}
