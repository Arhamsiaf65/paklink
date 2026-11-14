import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Centered max-width wrapper used by every section.
 * Single source of truth for the page's horizontal rhythm.
 */
export function Container({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("mx-auto w-full max-w-[1120px] px-6 sm:px-8", className)}
      {...props}
    />
  );
}
