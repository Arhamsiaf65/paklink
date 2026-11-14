import * as React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "w-full rounded-[10px] border border-line bg-card px-[14px] py-[12px] text-[14px] text-text focus:border-ink focus:outline-none transition-colors duration-200",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";
