import React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertType = "success" | "error" | "warning" | "info";

interface AlertProps {
  type: AlertType;
  message?: string;
  children?: React.ReactNode;
  className?: string;
  onClose?: () => void;
}

const alertConfig: Record<AlertType, { icon: React.ComponentType<{ className?: string }>; containerClass: string; iconClass: string }> = {
  success: {
    icon: CheckCircle2,
    containerClass: "bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-500",
    iconClass: "text-green-600 dark:text-green-500",
  },
  error: {
    icon: AlertCircle,
    containerClass: "bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-500",
    iconClass: "text-red-600 dark:text-red-500",
  },
  warning: {
    icon: AlertTriangle,
    containerClass: "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-500",
    iconClass: "text-amber-600 dark:text-amber-500",
  },
  info: {
    icon: Info,
    containerClass: "bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-500",
    iconClass: "text-blue-600 dark:text-blue-500",
  },
};

export function Alert({ type, message, children, className, onClose }: AlertProps) {
  const config = alertConfig[type];
  const Icon = config.icon;

  return (
    <div className={cn("p-4 rounded-xl border flex gap-3 text-sm font-medium", config.containerClass, className)}>
      <Icon className={cn("w-5 h-5 shrink-0 mt-0.5", config.iconClass)} />
      <div className="flex-1">
        {message && <p>{message}</p>}
        {children}
      </div>
      {onClose && (
        <button onClick={onClose} className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-colors ml-auto self-start">
          <svg className="w-4 h-4 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      )}
    </div>
  );
}
