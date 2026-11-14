"use client";

// Client component: it renders APP_ACTIONS from app-preview, which is a client module.
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-logo";
import { APP_ACTIONS, MapArt, MapPin } from "@/components/marketing/app-preview";
import { cn } from "@/lib/utils";

/** One quick-action row: a white card with a teal icon and a label, as in the brand mock-up. */
function ActionRow({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-paper px-3.5 py-3 shadow-md">
      <span className="flex w-5 shrink-0 justify-center text-[15px] text-brand-fill" aria-hidden="true">
        {icon}
      </span>
      <span className="text-[13px] font-bold text-text">{label}</span>
    </li>
  );
}

/** The device: graphite frame, side keys, Dynamic Island and the app screen (logo, map card, three actions). */
function Iphone() {
  return (
    <div className="relative aspect-[9/19.2] w-full">
      <span className="iphone-key absolute -left-[3px] top-[15%] h-[4%] w-[3px] rounded-l" aria-hidden="true" />
      <span className="iphone-key absolute -left-[3px] top-[22%] h-[7%] w-[3px] rounded-l" aria-hidden="true" />
      <span className="iphone-key absolute -left-[3px] top-[31%] h-[7%] w-[3px] rounded-l" aria-hidden="true" />
      <span className="iphone-key absolute -right-[3px] top-[26%] h-[11%] w-[3px] rounded-r" aria-hidden="true" />

      <div className="iphone-frame h-full w-full rounded-[14%/6.6%] p-[1.8%]">
        <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[12.6%/5.8%] bg-card px-[7%] pb-[6%] pt-[4.5%]">
          <div className="flex items-center justify-between px-[5%] text-[9px] font-bold text-text" aria-hidden="true">
            <span>9:41</span>
            <span>5G ▮</span>
          </div>
          <span className="absolute left-1/2 top-0 h-[4%] w-[42%] -translate-x-1/2 rounded-b-[18px] bg-black" aria-hidden="true" />

          <div className="mt-[9%] flex justify-center">
            <span className="flex items-center gap-1.5 text-[17px] font-extrabold text-text">
              <BrandMark size={22} />
              Pak<span className="-ml-1.5 text-brand-accent">Link</span>
            </span>
          </div>

          <div className="relative mt-[7%] h-[30%] shrink-0 overflow-hidden rounded-2xl border border-line">
            <MapArt />
            <MapPin />
          </div>

          <ul className="mt-[6%] space-y-2.5">
            {APP_ACTIONS.map((action) => (
              <ActionRow key={action.label} icon={action.icon} label={action.label} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** An iPhone sliding into a tilted mint card: the card's bottom edge crops the phone, so no frame shows below it. */
export function PhoneMockup({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-[4/4.7] w-full max-w-[520px]", className)} role="img" aria-label="An iPhone showing the PakLink map with your car's location, Find My Car, Anonymous Call and Nearby Parking">
      <div className="absolute left-[3%] top-[36%] h-14 w-14 rounded-[60%_40%_55%_45%] bg-brand-mint" aria-hidden="true" />
      <div className="absolute inset-x-[7%] bottom-[3%] top-[6%] rotate-[-8deg] overflow-hidden rounded-[44px] bg-gradient-to-br from-brand-mint to-primary-soft" aria-hidden="true">
        <div className="absolute left-1/2 top-[15%] w-[60%] -translate-x-1/2 rotate-[17deg]">
          <Iphone />
        </div>
      </div>
    </div>
  );
}
