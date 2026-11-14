"use client";

import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface OwnerNotificationProps {
  className?: string;
  message?: string;
}

export function OwnerNotification({ 
  className, 
  message = "Someone reported your headlights are on." 
}: OwnerNotificationProps) {
  return (
    <div className={cn("w-full max-w-sm mx-auto bg-white p-6 rounded-[2.5rem] shadow-[0_20px_40px_rgba(0,0,0,0.08)] border border-zinc-100 relative overflow-hidden", className)}>
      {/* Top notch simulation for Apple Human Interface feel */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-black rounded-b-3xl" />
      
      <div className="mt-8 mb-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#FFD233] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-black" />
          </div>
          <span className="font-semibold text-zinc-900 text-sm tracking-tight">PakLink Secure</span>
        </div>
        <span className="text-xs text-zinc-400 font-medium">Just now</span>
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="bg-zinc-50 rounded-3xl p-5 border border-zinc-100"
      >
        <p className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-2">New Alert</p>
        <h3 className="text-black text-xl font-semibold leading-tight mb-4">
          {message}
        </h3>
        
        <button className="w-full bg-black hover:bg-zinc-800 text-white rounded-2xl py-3.5 px-4 flex items-center justify-between transition-colors">
          <span className="font-medium text-sm">Acknowledge & Reply</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );
}
