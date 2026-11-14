"use client";

// Client component: @ant-design/icons uses React context, which server components cannot load.
import type { ReactNode } from "react";
import { EnvironmentFilled, PhoneFilled } from "@ant-design/icons";

export interface AppAction {
  icon: ReactNode;
  label: string;
}

/** The three quick actions of the PakLink app, shared by the phone mock-up and the hero's floating card. */
export const APP_ACTIONS: AppAction[] = [
  { icon: <EnvironmentFilled />, label: "Find My Car" },
  { icon: <PhoneFilled />, label: "Anonymous Call" },
  {
    icon: <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-brand-fill text-[11px] font-extrabold text-brand-ink">P</span>,
    label: "Nearby Parking",
  },
];

const MAP_ROADS = ["M-10 90 210 130", "M-10 250 210 215", "M-10 340 210 330", "M52 -10 92 440", "M150 -10 120 440"];

/** Street map art: water, a park, building blocks, main roads and the walking route to the car. Fills its parent. */
export function MapArt() {
  return (
    <svg viewBox="0 0 200 430" className="h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="430" fill="var(--paper-dim)" />
      <path d="M-10 380C40 360 90 392 140 372S190 360 210 366V440H-10Z" fill="var(--sky-tint)" opacity="0.65" />
      <path d="M118 -10h60l-28 118-70 28-14-52Z" fill="var(--mint-tint)" opacity="0.85" />
      <g fill="var(--card)" opacity="0.95">
        <rect x="8" y="22" width="34" height="56" rx="4" />
        <rect x="8" y="142" width="34" height="46" rx="4" />
        <rect x="62" y="150" width="30" height="56" rx="4" />
        <rect x="160" y="150" width="34" height="50" rx="4" />
        <rect x="8" y="262" width="34" height="62" rx="4" />
        <rect x="62" y="262" width="30" height="62" rx="4" />
        <rect x="164" y="236" width="30" height="86" rx="4" />
      </g>
      <g stroke="var(--card)" strokeWidth="9" fill="none" strokeLinecap="round">
        {MAP_ROADS.map((d) => <path key={d} d={d} />)}
      </g>
      <g stroke="var(--line)" strokeWidth="0.8" fill="none">
        {MAP_ROADS.map((d) => <path key={d} d={d} />)}
      </g>
      <path d="M44 330C62 290 80 270 96 236S118 190 104 170" fill="none" stroke="var(--brand-fill)" strokeWidth="3" strokeDasharray="1 7" strokeLinecap="round" />
      <circle cx="44" cy="330" r="5" fill="var(--card)" stroke="var(--brand-fill)" strokeWidth="2.5" />
    </svg>
  );
}

/** Teal map pin with a pulsing ring, centred on its (relative) parent. */
export function MapPin({ size = 36 }: { size?: number }) {
  return (
    <>
      <span className="pin-pulse absolute left-1/2 top-[60%] h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-fill" aria-hidden="true" />
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[68%] leading-none text-brand-fill drop-shadow-md" style={{ fontSize: size }} aria-hidden="true">
        <EnvironmentFilled />
      </span>
    </>
  );
}
