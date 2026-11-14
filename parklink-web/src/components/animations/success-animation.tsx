"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";

interface SuccessAnimationProps {
  className?: string;
}

export function SuccessAnimation({ className }: SuccessAnimationProps) {
  return (
    <div className={`relative flex items-center justify-center w-32 h-32 ${className}`}>
      {/* Outer pulsing ring */}
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: [0.5, 1.2, 1.5], opacity: [0, 0.5, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
        className="absolute inset-0 rounded-full bg-yellow-400"
      />
      
      {/* Inner expanding circle */}
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.2 }}
        className="absolute w-20 h-20 rounded-full bg-yellow-400 shadow-[0_0_40px_rgba(250,204,21,0.6)]"
      />
      
      {/* Checkmark */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.4 }}
        className="relative z-10 flex items-center justify-center w-20 h-20 text-black"
      >
        <Check strokeWidth={4} className="w-10 h-10" />
      </motion.div>

      {/* Particle burst */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
          animate={{
            scale: [0, 1, 0],
            x: Math.cos((i * 60 * Math.PI) / 180) * 50,
            y: Math.sin((i * 60 * Math.PI) / 180) * 50,
            opacity: 0,
          }}
          transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
          className="absolute w-2 h-2 rounded-full bg-yellow-300"
        />
      ))}
    </div>
  );
}
