"use client";

import { motion } from "framer-motion";
import { Lightbulb, Car, AlertTriangle, HelpCircle, PhoneCall } from "lucide-react";
import { cn } from "@/lib/utils";

interface MessageSelectionProps {
  className?: string;
  onSelect?: (message: string) => void;
}

const actions = [
  { id: "headlights", label: "Headlights On", icon: Lightbulb },
  { id: "blocking", label: "Blocking Driveway", icon: Car },
  { id: "emergency", label: "Emergency", icon: AlertTriangle },
  { id: "assistance", label: "Need Assistance", icon: HelpCircle },
  { id: "call", label: "Call Owner", icon: PhoneCall, primary: true },
];

export function MessageSelection({ className, onSelect }: MessageSelectionProps) {
  return (
    <div className={cn("w-full max-w-sm mx-auto bg-white dark:bg-zinc-950 p-6 rounded-3xl shadow-2xl border border-zinc-100 dark:border-zinc-800", className)}>
      <div className="mb-6 text-center">
        <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Quick Actions</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Select a message to send securely</p>
      </div>

      <div className="space-y-3">
        {actions.map((action, index) => (
          <motion.button
            key={action.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            onClick={() => onSelect?.(action.id)}
            className={cn(
              "w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-200",
              action.primary
                ? "bg-[#FFD233] hover:bg-[#FFC000] text-black shadow-md"
                : "bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            )}
          >
            <div className={cn(
              "p-2 rounded-xl flex items-center justify-center",
              action.primary ? "bg-black/10" : "bg-white dark:bg-zinc-800 shadow-sm"
            )}>
              <action.icon className="w-5 h-5" />
            </div>
            <span className="font-medium">{action.label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
