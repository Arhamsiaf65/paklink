"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Magnetic } from "@/components/motion/magnetic";
import { Eyebrow, MaskedHeadline } from "./primitives";
import { SmartTagSticker } from "./smart-tag";
import { DURATION, EASE_OUT } from "./motion-tokens";

interface Plan {
  id: "simple" | "pro" | "premium" | "family";
  name: string;
  /** Short label for the segmented control. */
  tab: string;
  price: number;
  stickerCount: 1 | 4;
  unit: string;
  summary: string;
  features: readonly string[];
  cta: string;
  badge?: string;
  /** What the same stickers cost bought one by one — drives the savings line. */
  regularPrice?: number;
}

/** Mirrors the plans on /pricing — that page is what checkout actually charges. */
const PLANS = [
  {
    id: "simple",
    name: "Simple",
    tab: "Simple",
    price: 500,
    stickerCount: 1,
    unit: "/sticker",
    summary: "Essential protection with messaging and basic emergency contacts.",
    features: ["Direct messaging via QR scan", "Up to 2 emergency contacts"],
    cta: "Choose Simple",
  },
  {
    id: "pro",
    name: "Pro",
    tab: "Pro",
    price: 1200,
    stickerCount: 1,
    unit: "/sticker",
    summary: "Enhanced privacy with in-app calling capabilities.",
    features: ["Direct messaging via QR scan", "Unlimited emergency contacts", "In-app voice calls (VoIP)"],
    cta: "Choose Pro",
    badge: "Most popular",
  },
  {
    id: "premium",
    name: "Premium",
    tab: "Premium",
    price: 2500,
    stickerCount: 1,
    unit: "/sticker",
    summary: "Ultimate accessibility with direct cellular calling.",
    features: [
      "Direct messaging via QR scan",
      "Unlimited emergency contacts",
      "In-app voice calls (VoIP)",
      "Direct SIM calling integration",
    ],
    cta: "Choose Premium",
  },
  {
    id: "family",
    name: "Family Pack",
    tab: "Family",
    price: 4000,
    stickerCount: 4,
    unit: "/4 stickers",
    summary: "Secure every family vehicle with 4 Pro stickers.",
    features: ["4 Pro stickers", "Unlimited emergency contacts", "In-app voice calls (VoIP)", "One bundle price"],
    cta: "Choose Family Pack",
    badge: "Best value",
    regularPrice: 4800,
  },
] as const satisfies readonly Plan[];

const DEFAULT_PLAN: Plan = PLANS[1];
const FEATURE_ROWS = Math.max(...PLANS.map((plan) => plan.features.length));

function savingsLine(plan: Plan): { perSticker: number; percentOff: number } | null {
  if (!plan.regularPrice) return null;
  return {
    perSticker: Math.round(plan.price / plan.stickerCount),
    percentOff: Math.round((1 - plan.price / plan.regularPrice) * 100),
  };
}

const ASSURANCES = ["No monthly fees — pay once", "No app needed for whoever scans", "Free email & web alerts, for life"];

function AnimatedPrice({ value }: { value: number }) {
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const display = useTransform(motionValue, (latest) => Math.round(latest).toLocaleString("en-US"));

  useEffect(() => {
    if (prefersReducedMotion) {
      motionValue.set(value);
      return;
    }
    const controls = animate(motionValue, value, { duration: DURATION.slow, ease: EASE_OUT });
    return () => controls.stop();
  }, [value, motionValue, prefersReducedMotion]);

  return <motion.span className="tabular-nums">{display}</motion.span>;
}

const FAN_LAYOUT = {
  1: [
    { x: 0, y: 0, rotate: -4 },
    { x: 0, y: 6, rotate: -2 },
    { x: 0, y: 10, rotate: 1 },
    { x: 0, y: 14, rotate: 3 },
  ],
  4: [
    { x: -66, y: 16, rotate: -14 },
    { x: -22, y: 0, rotate: -5 },
    { x: 22, y: 0, rotate: 5 },
    { x: 66, y: 16, rotate: 14 },
  ],
} as const;

/** The real stickers on a stage: one for Standard, fanning out to four for the Family Pack. */
function StickerFan({ tagCount }: { tagCount: 1 | 4 }) {
  const layout = FAN_LAYOUT[tagCount];
  return (
    <div className="relative h-[260px] md:h-[300px] flex items-center justify-center" aria-hidden>
      {layout.map((position, i) => {
        const isHidden = tagCount === 1 && i > 0;
        return (
          <motion.div
            key={i}
            className="absolute"
            style={{ zIndex: tagCount === 1 ? 4 - i : i === 1 || i === 2 ? 3 : 2 }}
            initial={false}
            animate={{ ...position, opacity: isHidden ? 0 : 1, scale: isHidden ? 0.92 : 1 }}
            transition={{ duration: 0.7, delay: (tagCount === 4 ? i : 3 - i) * 0.05, ease: EASE_OUT }}
          >
            <SmartTagSticker width={104} showCaption={false} />
          </motion.div>
        );
      })}
    </div>
  );
}

/** Lines shared by both plans stay still; only the lines that differ swap. */
function FeatureRow({ text, index }: { text: string; index: number }) {
  return (
    <li className="flex items-start gap-3 text-[14.5px] text-text min-h-[22px]">
      <CheckCircle2 className="w-[18px] h-[18px] text-green mt-0.5 shrink-0" />
      <span className="relative overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={text}
            className="block"
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            exit={{ y: "-100%", opacity: 0 }}
            transition={{ duration: DURATION.fast, delay: index * 0.03, ease: EASE_OUT }}
          >
            {text}
          </motion.span>
        </AnimatePresence>
      </span>
    </li>
  );
}

function PlanToggle({ activeId, onChange }: { activeId: Plan["id"]; onChange: (id: Plan["id"]) => void }) {
  return (
    <div
      role="radiogroup"
      aria-label="Choose a plan"
      className="relative grid p-1 rounded-2xl bg-paper border border-line"
      style={{ gridTemplateColumns: `repeat(${PLANS.length}, minmax(0, 1fr))` }}
    >
      {PLANS.map((plan) => {
        const isActive = plan.id === activeId;
        return (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(plan.id)}
            className={`relative z-10 rounded-xl py-2.5 text-[13px] font-semibold transition-colors duration-300 ${isActive ? "text-on-ink" : "text-text-dim hover:text-text"}`}
          >
            {isActive && (
              <motion.span
                layoutId="plan-toggle-thumb"
                transition={{ duration: DURATION.base, ease: EASE_OUT }}
                className="absolute inset-0 -z-10 rounded-xl bg-ink"
              />
            )}
            {plan.tab}
          </button>
        );
      })}
    </div>
  );
}

export function PricingSwitcher() {
  const [activeId, setActiveId] = useState<Plan["id"]>(DEFAULT_PLAN.id);
  const plan: Plan = PLANS.find((candidate) => candidate.id === activeId) ?? DEFAULT_PLAN;
  const savings = savingsLine(plan);

  return (
    <section id="pricing" className="bg-paper py-24 lg:py-32">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 grid lg:grid-cols-12 gap-12 lg:gap-14 items-center">
        <div className="lg:col-span-5">
          <Eyebrow className="mb-6">Pricing</Eyebrow>
          <MaskedHeadline
            className="font-display font-bold tracking-tight text-text text-[clamp(36px,11vw,44px)] leading-[1.0] md:text-[60px]"
            lines={["Pay once.", "*Reachable*", "*for life.*"]}
          />
          <p className="mt-6 text-[16.5px] leading-relaxed text-text-dim max-w-[420px]">
            Simple, transparent pricing. Get your tags and peace of mind today.
          </p>
          <ul className="mt-10 flex flex-col">
            {ASSURANCES.map((assurance, i) => (
              <motion.li
                key={assurance}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: DURATION.base, delay: 0.2 + i * 0.08, ease: EASE_OUT }}
                className="flex items-center gap-4 py-3.5 border-t border-line last:border-b"
              >
                <span className="font-mono text-[12px] text-amber-text">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[15px] font-semibold text-text">{assurance}</span>
              </motion.li>
            ))}
          </ul>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: DURATION.slow, ease: EASE_OUT }}
          className="lg:col-span-7"
        >
          <div className="bg-card border border-line rounded-[28px] shadow-md overflow-hidden grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="relative bg-paper-dim border-b md:border-b-0 md:border-r border-line flex flex-col justify-between p-5 md:p-6">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(255,178,56,0.18),transparent_65%)] pointer-events-none" />
              <div className="relative flex items-center justify-between h-7">
                <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-text-faint">What you get</span>
                <AnimatePresence>
                  {plan.badge && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: DURATION.fast }}
                      className="rounded-full px-2.5 py-1 text-[12px] font-semibold bg-green-500/15 text-green-text"
                    >
                      {plan.badge}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <StickerFan tagCount={plan.stickerCount} />
              <p className="relative text-center font-mono text-[12px] text-text-dim">
                &times; {plan.stickerCount} windshield sticker{plan.stickerCount > 1 ? "s" : ""}
              </p>
            </div>

            <div className="p-6 md:p-8 flex flex-col">
              <PlanToggle activeId={activeId} onChange={setActiveId} />

              <div className="mt-8 flex items-baseline gap-2 font-display text-text">
                <span className="text-[20px] font-semibold text-text-dim">Rs</span>
                <span className="text-[60px] md:text-[68px] font-bold leading-none tracking-tight">
                  <AnimatedPrice value={plan.price} />
                </span>
                <span className="text-[15px] text-text-dim font-sans">{plan.unit}</span>
              </div>
              <div className="min-h-[40px] sm:min-h-[22px] mt-3 overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={plan.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                    className="text-[14px] text-text-dim"
                  >
                    {savings ? (
                      <>
                        Rs {savings.perSticker.toLocaleString("en-US")} per sticker &middot;{" "}
                        <span className="font-semibold text-green">save {savings.percentOff}%</span>
                      </>
                    ) : (
                      plan.summary
                    )}
                  </motion.p>
                </AnimatePresence>
              </div>

              <ul aria-live="polite" className="flex flex-col gap-3 border-t border-line mt-7 pt-7" style={{ minHeight: `${FEATURE_ROWS * 22 + (FEATURE_ROWS - 1) * 12 + 28}px` }}>
                {plan.features.map((feature, i) => (
                  <FeatureRow key={i} text={feature} index={i} />
                ))}
              </ul>

              <Magnetic className="w-full mt-8">
                <Link href="/pricing" className="btn btn-ink w-full !py-4">
                  {plan.cta} <ArrowRight className="w-4 h-4" />
                </Link>
              </Magnetic>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
