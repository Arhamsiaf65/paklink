"use client";

import { useState, type ComponentType } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Briefcase, Building, PartyPopper, Plane, Plus, ShieldCheck, ShoppingBag, Tag } from "lucide-react";
import { Magnetic } from "@/components/motion/magnetic";
import { Eyebrow, MaskedHeadline, ViewfinderFrame } from "./primitives";
import { DURATION, EASE_OUT } from "./motion-tokens";

interface Industry {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  image: string;
}

const INDUSTRIES: Industry[] = [
  {
    title: "Events & Venues",
    description: "Seamless parking for guests. Log entries, notify owners, and manage large events effortlessly.",
    icon: PartyPopper,
    image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=1400&h=875",
  },
  {
    title: "Residential Societies",
    description: "Control visitor parking, improve security and ensure smooth vehicle movement in your community.",
    icon: Building,
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&q=80&w=1400&h=875",
  },
  {
    title: "Shopping Malls",
    description: "Reduce congestion, manage parking zones and quickly resolve vehicle blocking issues.",
    icon: ShoppingBag,
    image: "https://images.unsplash.com/photo-1519567281799-971525526b0f?auto=format&fit=crop&q=80&w=1400&h=875",
  },
  {
    title: "Corporate Offices",
    description: "Manage employee parking, visitors and company fleets with complete visibility and control.",
    icon: Briefcase,
    image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=1400&h=875",
  },
  {
    title: "Hospitals",
    description: "Ensure quick access for emergency vehicles and manage staff & visitor parking efficiently.",
    icon: Plus,
    image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=1400&h=875",
  },
  {
    title: "Airports & Transport",
    description: "Streamline vehicle flow, manage pick & drop zones and communicate with drivers instantly.",
    icon: Plane,
    image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&q=80&w=1400&h=875",
  },
];

const formatIndex = (index: number) => String(index + 1).padStart(2, "0");

function IndustryIndex({ activeIndex, onSelect }: { activeIndex: number; onSelect: (index: number) => void }) {
  return (
    <ul role="tablist" aria-label="Industries" className="hidden lg:flex flex-col">
      {INDUSTRIES.map((industry, index) => {
        const isActive = index === activeIndex;
        return (
          <li key={industry.title} className="border-t border-[color:var(--ink-line)] last:border-b">
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onMouseEnter={() => onSelect(index)}
              onFocus={() => onSelect(index)}
              onClick={() => onSelect(index)}
              className={`relative w-full flex items-center gap-4 py-4 text-left transition-colors duration-300 ${
                isActive ? "text-on-ink" : "text-on-ink-dim hover:text-on-ink"
              }`}
            >
              <span className="font-mono text-[12px] w-6">{formatIndex(index)}</span>
              <span className="font-display text-[19px] font-semibold tracking-tight flex-1">{industry.title}</span>
              <ArrowUpRight className={`w-4 h-4 transition-all duration-300 ${isActive ? "opacity-100 text-amber" : "opacity-0 -translate-x-1"}`} />
              {isActive && (
                <motion.span
                  layoutId="industry-indicator"
                  transition={{ duration: DURATION.base, ease: EASE_OUT }}
                  className="absolute -top-px left-0 right-0 h-[2px] bg-amber"
                />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function IndustryChips({ activeIndex, onSelect }: { activeIndex: number; onSelect: (index: number) => void }) {
  return (
    <div role="tablist" aria-label="Industries" className="lg:hidden -mx-6 md:-mx-12 px-6 md:px-12 flex gap-2 overflow-x-auto snap-x pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {INDUSTRIES.map((industry, index) => {
        const isActive = index === activeIndex;
        const Icon = industry.icon;
        return (
          <button
            key={industry.title}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(index)}
            className={`snap-start shrink-0 flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold border transition-colors ${
              isActive ? "bg-amber text-amber-ink border-transparent" : "border-[color:var(--ink-line)] text-on-ink-dim"
            }`}
          >
            <Icon className="w-4 h-4" /> {industry.title}
          </button>
        );
      })}
    </div>
  );
}

function IndustryViewer({ activeIndex }: { activeIndex: number }) {
  const industry = INDUSTRIES[activeIndex];
  if (!industry) return null;
  const Icon = industry.icon;

  return (
    <div>
      <ViewfinderFrame inset={-12} cornerSize={30}>
        <div className="relative aspect-[4/3] lg:aspect-[16/10] rounded-[24px] overflow-hidden bg-[color:var(--ink-soft)]">
          <AnimatePresence initial={false}>
            <motion.img
              key={industry.image}
              src={industry.image}
              alt={industry.title}
              initial={{ clipPath: "inset(0% 0% 0% 100%)", scale: 1.08 }}
              animate={{ clipPath: "inset(0% 0% 0% 0%)", scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.2, delay: 0.5 } }}
              transition={{ duration: DURATION.slow, ease: EASE_OUT }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent pointer-events-none" />

          <span className="absolute top-5 right-5 font-mono text-[12px] tracking-[0.1em] text-white/80 bg-black/30 rounded-full px-3 py-1">
            {formatIndex(activeIndex)} / {formatIndex(INDUSTRIES.length - 1)}
          </span>

          <div className="hidden lg:block absolute left-8 right-8 bottom-8 text-white">
            <AnimatePresence mode="wait">
              <motion.div
                key={industry.title}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: DURATION.fast, ease: EASE_OUT }}
              >
                <span className="w-11 h-11 rounded-xl bg-amber text-[#3A2900] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="font-display text-[34px] font-bold tracking-tight leading-tight mb-2">{industry.title}</h3>
                <p className="text-[15.5px] leading-relaxed text-white/80 max-w-[480px]">{industry.description}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </ViewfinderFrame>

      <div className="lg:hidden mt-6 min-h-[110px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={industry.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.fast, ease: EASE_OUT }}
          >
            <h3 className="font-display text-[24px] font-bold tracking-tight mb-1.5">{industry.title}</h3>
            <p className="text-[15px] leading-relaxed text-on-ink-dim">{industry.description}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export function BusinessSpotlight() {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <section id="business" className="bg-paper px-3 md:px-5 py-6">
      <div className="bg-ink text-on-ink rounded-[28px] lg:rounded-[40px] overflow-hidden">
        <div className="max-w-[1200px] mx-auto px-6 md:px-12 py-16 lg:py-24">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-12 lg:mb-16">
            <div className="lg:col-span-7">
              <Eyebrow className="mb-6 !text-amber-on-ink">For businesses</Eyebrow>
              <MaskedHeadline
                surface="ink"
                className="font-display font-bold tracking-tight text-[clamp(26px,7.4vw,40px)] leading-[1.05] md:text-[56px]"
                lines={["Smart vehicle management", "for *every business.*"]}
              />
            </div>
            <div className="lg:col-span-5">
              <p className="text-[16.5px] leading-relaxed text-on-ink-dim mb-7 max-w-[440px]">
                One smart tag. Endless possibilities. Simplify parking, communication, and security across your operations.
              </p>
              <div className="flex flex-wrap gap-3">
                <Magnetic>
                  <Link href="/sign-up" className="btn btn-amber">
                    Get started <ArrowRight className="w-4 h-4" />
                  </Link>
                </Magnetic>
                <Link href="/pricing" className="btn border-[color:var(--ink-line)] text-on-ink hover:border-[color:var(--on-ink-dim)]">
                  <Tag className="w-4 h-4" /> View pricing
                </Link>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-4 min-w-0">
              <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-on-ink-dim mb-4">Perfect for any industry</p>
              <IndustryIndex activeIndex={activeIndex} onSelect={setActiveIndex} />
              <IndustryChips activeIndex={activeIndex} onSelect={setActiveIndex} />
            </div>
            <div className="lg:col-span-8 min-w-0">
              <IndustryViewer activeIndex={activeIndex} />
            </div>
          </div>

          <p className="mt-14 flex items-center gap-2 text-[13.5px] text-on-ink-dim">
            <ShieldCheck className="w-4 h-4 text-amber" /> Trusted by businesses across industries
          </p>
        </div>
      </div>

      {/* Warm the cache so switching industries never shows an empty frame. */}
      <div aria-hidden className="hidden">
        {INDUSTRIES.map((industry) => (
          <img key={industry.image} src={industry.image} alt="" />
        ))}
      </div>
    </section>
  );
}
