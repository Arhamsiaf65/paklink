import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "btn",
  {
    variants: {
      variant: {
        primary: "btn-amber",
        secondary: "btn-ink",
        ghost: "btn-ghost",
        ghostOnInk: "btn-ghost-onink",
      },
      size: {
        default: "",
        sm: "btn-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

/**
 * Exported so link-based CTAs (<a>) can share the exact same visual
 * treatment as <Button> without nesting an interactive element inside one.
 */
export { buttonVariants };
