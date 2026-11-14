
import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "w-full rounded-[10px] border border-line bg-card px-[14px] py-[12px] text-[14px] text-text placeholder:text-text-dim focus:border-ink focus:outline-none transition-colors duration-200",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
