"use client";

import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Trash2, ShieldOff, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type ConfirmVariant = "danger" | "warning" | "success" | "info";

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: ConfirmVariant;
}

const variantConfig = {
  danger: {
    icon: Trash2,
    iconBg: "bg-red-500/20 text-red-500",
    confirmBtn: "bg-red-500 hover:bg-red-600 text-white shadow-[0_4px_14px_0_rgba(239,68,68,0.39)]",
  },
  warning: {
    icon: AlertTriangle,
    iconBg: "bg-amber-500/20 text-amber-500",
    confirmBtn: "bg-amber-500 hover:bg-amber-600 text-white shadow-[0_4px_14px_0_rgba(245,158,11,0.39)]",
  },
  success: {
    icon: Check,
    iconBg: "bg-green-500/20 text-green-500",
    confirmBtn: "bg-green-500 hover:bg-green-600 text-white shadow-[0_4px_14px_0_rgba(34,197,94,0.39)]",
  },
  info: {
    icon: AlertTriangle,
    iconBg: "bg-blue-500/20 text-blue-500",
    confirmBtn: "bg-blue-500 hover:bg-blue-600 text-white shadow-[0_4px_14px_0_rgba(59,130,246,0.39)]",
  },
};

export function ConfirmModal({
  isOpen,
  title = "Are you sure?",
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  variant = "warning",
}: ConfirmModalProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="relative w-full max-w-sm bg-card border border-line rounded-3xl p-6 shadow-2xl overflow-hidden"
          >
            {/* Background glowing orb effect */}
            <div className={cn("absolute -top-24 -left-24 w-48 h-48 rounded-full blur-3xl opacity-20", config.iconBg.split(" ")[0])} />

            <div className="relative z-10 flex flex-col items-center text-center">
              <div className={cn("w-16 h-16 rounded-full flex items-center justify-center mb-4 ring-8 ring-white/5", config.iconBg)}>
                <Icon className="w-8 h-8" />
              </div>
              
              <h3 className="text-xl font-bold text-ink mb-2">{title}</h3>
              <p className="text-sm text-text-dim mb-8">{message}</p>
              
              <div className="flex w-full gap-3">
                <button
                  onClick={onCancel}
                  className="flex-1 px-4 py-3 rounded-xl font-semibold text-ink bg-paper border border-line hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                >
                  {cancelText}
                </button>
                <button
                  onClick={onConfirm}
                  className={cn("flex-1 px-4 py-3 rounded-xl font-bold transition-all", config.confirmBtn)}
                >
                  {confirmText}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
