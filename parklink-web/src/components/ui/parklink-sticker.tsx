"use client";

import { cn } from "@/lib/utils";
import { QrCode } from "lucide-react";

interface ParkLinkStickerProps {
  className?: string;
  variant?: "windshield" | "bumper" | "bike";
}

export function ParkLinkSticker({ className, variant = "windshield" }: ParkLinkStickerProps) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center bg-white rounded-2xl shadow-xl overflow-hidden border border-zinc-100",
        variant === "windshield" && "w-48 h-64",
        variant === "bumper" && "w-64 h-32 flex-row",
        variant === "bike" && "w-32 h-40",
        className
      )}
    >
      {/* Top accent */}
      <div
        className={cn(
          "bg-[#FFD233] absolute top-0 left-0",
          variant === "bumper" ? "w-4 h-full" : "w-full h-4"
        )}
      />

      <div
        className={cn(
          "flex flex-1 p-4",
          variant === "bumper" ? "flex-row items-center w-full ml-4 gap-6" : "flex-col items-center justify-between w-full mt-4"
        )}
      >
        {/* Logo/Brand */}
        <div className={cn("flex flex-col items-center", variant === "bumper" && "items-start")}>
          <div className="font-bold text-black tracking-tight text-xl flex items-center gap-0">
            <img src="/logo-light.png" alt="P" className="w-6 h-6" />
            <span className="-ml-1 font-display">ak<span className="text-[#FFB238]">Link</span></span>
          </div>
        </div>

        {/* QR Code Placeholder */}
        <div className="bg-zinc-100 p-2 rounded-xl flex items-center justify-center border border-zinc-200">
          <QrCode className="w-20 h-20 text-zinc-900" strokeWidth={1.5} />
        </div>

        {/* Call to action */}
        <div className={cn("text-center", variant === "bumper" && "text-left")}>
          <p className="text-[10px] font-semibold tracking-wider uppercase text-zinc-500 mb-0.5">
            Privacy First
          </p>
          <p className="text-sm font-bold text-black leading-tight">
            Scan to Contact Owner
          </p>
        </div>
      </div>
    </div>
  );
}
