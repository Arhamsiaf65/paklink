"use client";

import { motion } from "framer-motion";

export function ParkLinkLogoAnimation({ className }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <motion.svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Connection Line */}
        <motion.path
          d="M 30 60 L 90 60"
          stroke="#000"
          className="dark:stroke-white"
          strokeWidth="4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1, ease: "easeInOut" }}
        />
        
        {/* Left Node (Car 1) */}
        <motion.circle
          cx="30"
          cy="60"
          r="12"
          fill="#000"
          className="dark:fill-white"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2, type: "spring" }}
        />
        
        {/* Right Node (Car 2 / App) */}
        <motion.circle
          cx="90"
          cy="60"
          r="12"
          fill="#FFD233" // Yellow Accent
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.5, delay: 0.6, type: "spring" }}
        />

        {/* Outer Ring Pulse on Right Node */}
        <motion.circle
          cx="90"
          cy="60"
          r="20"
          stroke="#FFD233"
          strokeWidth="2"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1.5, opacity: [0, 1, 0] }}
          transition={{ duration: 2, delay: 1, repeat: Infinity, ease: "easeOut" }}
        />
      </motion.svg>
    </div>
  );
}
