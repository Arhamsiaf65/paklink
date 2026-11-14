"use client";

import { cn } from "@/lib/utils";

interface ProceduralBackgroundProps {
  className?: string;
  variant?: "light" | "dark";
}

export function ProceduralBackground({ className, variant = "light" }: ProceduralBackgroundProps) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden pointer-events-none -z-10", className)}>
      <div
        className="absolute inset-0 opacity-50 mix-blend-soft-light"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
      <div
        className={cn(
          "absolute inset-0",
          variant === "dark"
            ? "bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-800 via-zinc-950 to-black"
            : "bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-yellow-50 via-white to-zinc-100"
        )}
      />
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-yellow-400/20 blur-[100px] animate-pulse" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[40%] h-[40%] rounded-full bg-zinc-400/20 blur-[100px] animate-pulse" style={{ animationDelay: "2s" }} />
    </div>
  );
}
