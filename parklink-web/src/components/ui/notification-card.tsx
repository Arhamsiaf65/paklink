"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { MessageSquare } from "lucide-react";

interface NotificationCardProps {
  title?: string;
  message: string;
  time?: string;
  className?: string;
}

export function NotificationCard({
  title = "PakLink Alert",
  message,
  time = "now",
  className,
}: NotificationCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/20 bg-white/70 p-4 shadow-[0_8px_30px_rgb(0,0,0,0.12)] backdrop-blur-xl dark:border-white/10 dark:bg-black/60",
        className
      )}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-400 text-black shadow-inner">
          <MessageSquare className="h-5 w-5 fill-current" />
        </div>
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{time}</p>
          </div>
          <p className="text-sm leading-snug text-zinc-600 dark:text-zinc-300">
            {message}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
