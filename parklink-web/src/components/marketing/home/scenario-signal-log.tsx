"use client";

import { useRef, type ComponentType } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useLenis } from "lenis/react";
import { ArrowRight, CarFront, Fuel, HeartPulse, Lightbulb, Lock, Package, ShieldAlert } from "lucide-react";
import { Magnetic } from "@/components/motion/magnetic";
import { useCompactScrollStorytelling, useScrollStorytelling } from "@/hooks/use-media-query";
import { Eyebrow, MaskedHeadline, ViewfinderFrame } from "./primitives";
import { DURATION, EASE_OUT, useSlotEntry, useSlotShift, useSlotVisibility } from "./motion-tokens";

interface Scenario {
  title: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  image: string | null;
  alert: string;
  priority?: boolean;
}

const SCENARIOS: Scenario[] = [
  {
    title: "When someone you love is driving",
    description: "Your spouse, parents, or children — anyone nearby can instantly notify you in an emergency. No phone number shared, no delay.",
    icon: HeartPulse,
    image: "/got-accident.png",
    alert: "Emergency reported at your vehicle. Your emergency contacts have been alerted.",
    priority: true,
  },
  {
    title: "Blocked vehicle",
    description: "Someone needs to leave, but your car is in the way. They scan your tag and you're notified instantly.",
    icon: CarFront,
    image: "/block-driveway.jpg",
    alert: "Your car is blocking a driveway. Someone is waiting to get out.",
  },
  {
    title: "Someone hit your car",
    description: "A responsible driver wants to report the damage and take responsibility — no hunting for your number.",
    icon: ShieldAlert,
    image: "/hit-parked-car.jpg",
    alert: "A driver reported damage to your car and wants to make it right.",
  },
  {
    title: "Lights left on",
    description: "Headlights or fog lights still on. A passerby warns you before your battery drains.",
    icon: Lightbulb,
    image: "/fog-lights.png",
    alert: "Your headlights are still on.",
  },
  {
    title: "Fuel or fluid leak",
    description: "Someone notices something leaking from your vehicle and flags it before it becomes a bigger problem.",
    icon: Fuel,
    image: "/petrol-leaking.jpg",
    alert: "Someone spotted a fluid leak under your car.",
  },
  {
    title: "Something left behind",
    description: "A bag, a wallet, keys — someone can let you know what they found without ever meeting in person.",
    icon: Package,
    image: null,
    alert: "Someone found an item that belongs to you.",
  },
];

const TOTAL = SCENARIOS.length;
const formatIndex = (index: number) => String(index).padStart(2, "0");

function AlertCard({ scenario, className }: { scenario: Scenario; className?: string }) {
  return (
    <div className={`bg-card border border-line rounded-2xl shadow-lg p-4 w-[300px] ${className ?? ""}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-text-faint">
          <span className={`w-1.5 h-1.5 rounded-full ${scenario.priority ? "bg-red" : "bg-amber"}`} />
          PakLink · now
        </span>
        {scenario.priority && <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold bg-red-500/15 text-red-text">Urgent</span>}
      </div>
      <p className="text-[14px] leading-snug font-semibold text-text">{scenario.alert}</p>
      <p className="mt-3 pt-3 border-t border-line-soft flex items-center gap-1.5 text-[12px] text-text-dim">
        <Lock className="w-3 h-3" aria-hidden="true" /> Sender&apos;s number hidden · Yours too
      </p>
    </div>
  );
}

function ScenarioVisual({ scenario }: { scenario: Scenario }) {
  const Icon = scenario.icon;
  if (scenario.image) {
    return <img src={scenario.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />;
  }
  return (
    <div className="w-full h-full bg-ink flex items-center justify-center">
      <Icon className="w-24 h-24 text-amber opacity-90" />
    </div>
  );
}

/* ---------------------------------------------------------------- desktop */

interface SlotProps {
  scenario: Scenario;
  index: number;
  progress: MotionValue<number>;
}

function StackedImage({ scenario, index, progress }: SlotProps) {
  const visibility = useSlotEntry(progress, index, TOTAL);
  const scale = useTransform(visibility, [0, 1], [1.08, 1]);
  return (
    <motion.div style={{ opacity: visibility }} className="absolute inset-0">
      <motion.div style={{ scale }} className="w-full h-full">
        <ScenarioVisual scenario={scenario} />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
    </motion.div>
  );
}

function StackedAlert({ scenario, index, progress, placement = "bottom-0 left-0" }: SlotProps & { placement?: string }) {
  const visibility = useSlotVisibility(progress, index, TOTAL);
  const y = useSlotShift(progress, index, TOTAL, 18);
  return (
    <motion.div style={{ opacity: visibility, y }} className={`absolute ${placement}`}>
      <AlertCard scenario={scenario} />
    </motion.div>
  );
}

function StackedCopy({ scenario, index, progress, compact = false }: SlotProps & { compact?: boolean }) {
  const visibility = useSlotVisibility(progress, index, TOTAL);
  const y = useSlotShift(progress, index, TOTAL, compact ? 24 : 32);
  const Icon = scenario.icon;
  return (
    <motion.div style={{ opacity: visibility, y }} className={`absolute inset-0 flex flex-col ${compact ? "justify-start" : "justify-end"}`}>
      <div className={`flex items-center gap-3 ${compact ? "mb-3" : "mb-5"}`}>
        <span className="w-11 h-11 rounded-xl bg-amber-500/15 flex items-center justify-center">
          <Icon className="w-5 h-5 text-amber-deep" />
        </span>
        {scenario.priority ? (
          <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-red-text">Most important</span>
        ) : (
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-text-faint">Scenario {formatIndex(index)}</span>
        )}
      </div>
      <h3 className={`font-display font-bold tracking-tight text-text ${compact ? "text-[26px] leading-[1.08] mb-2.5" : "text-[44px] leading-[1.02] mb-5"}`}>{scenario.title}</h3>
      <p className={`leading-relaxed text-text-dim max-w-[440px] ${compact ? "text-[14.5px]" : "text-[16.5px]"}`}>{scenario.description}</p>
    </motion.div>
  );
}

function ChapterButton({ scenario, index, progress, onSelect }: SlotProps & { onSelect: (index: number) => void }) {
  const visibility = useSlotVisibility(progress, index, TOTAL);
  const opacity = useTransform(visibility, [0, 1], [0.38, 1]);
  const markerScale = useTransform(visibility, [0, 1], [0, 1]);
  return (
    <motion.button
      type="button"
      onClick={() => onSelect(index)}
      style={{ opacity }}
      className="group relative flex items-center gap-4 py-1.5 text-left w-full hover:!opacity-100 transition-opacity"
    >
      <motion.span style={{ scaleX: markerScale }} className="absolute -left-[21px] top-1/2 -translate-y-1/2 w-3 h-[2px] bg-amber origin-left" />
      <span className="font-mono text-[12px] text-text-faint w-6">{formatIndex(index)}</span>
      <span className="text-[14px] font-semibold text-text">{scenario.title}</span>
    </motion.button>
  );
}

/** Brackets spread at every chapter boundary and re-lock mid-chapter: the frame "rescans" each new scene. */
function useRescanLock(progress: MotionValue<number>) {
  return useTransform(progress, (value) => {
    const local = (value * TOTAL) % 1;
    const distanceToBoundary = Math.min(local, 1 - local);
    if (value <= 0.001 || value >= 0.999) return 1;
    return Math.min(1, distanceToBoundary / 0.18);
  });
}

function PinnedSignalLog() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end end"] });
  const lock = useRescanLock(scrollYProgress);
  const railFill = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const counter = useTransform(scrollYProgress, (p) => formatIndex(Math.min(TOTAL - 1, Math.floor(p * TOTAL))));

  const lenis = useLenis();
  const scrollToChapter = (index: number) => {
    const container = containerRef.current;
    if (!container) return;
    const top = container.getBoundingClientRect().top + window.scrollY;
    const travel = container.offsetHeight - window.innerHeight;
    const target = top + ((index + 0.5) / TOTAL) * travel;
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.2 });
      return;
    }
    window.scrollTo({ top: target, behavior: "smooth" });
  };

  return (
    <div ref={containerRef} style={{ height: `${100 + TOTAL * 70}vh` }} className="relative">
      <div className="sticky top-0 h-screen flex items-center">
        <div className="max-w-[1200px] w-full mx-auto px-8 grid grid-cols-12 gap-12 items-center">
          <div className="col-span-5 flex flex-col h-[560px]">
            <nav aria-label="Scenarios" className="relative pl-5 mb-auto">
              <div className="absolute left-0 top-1 bottom-1 w-[2px] bg-line rounded-full overflow-hidden">
                <motion.div style={{ scaleY: railFill }} className="w-full h-full bg-amber origin-top" />
              </div>
              {SCENARIOS.map((scenario, index) => (
                <ChapterButton
                  key={scenario.title}
                  scenario={scenario}
                  index={index}
                  progress={scrollYProgress}
                  onSelect={scrollToChapter}
                />
              ))}
            </nav>

            <div className="relative h-[290px]">
              {SCENARIOS.map((scenario, index) => (
                <StackedCopy key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} />
              ))}
            </div>
          </div>

          <div className="col-span-7 relative">
            <div className="absolute -top-10 right-0 font-mono text-[12px] tracking-[0.1em] text-text-faint">
              <motion.span className="text-text font-semibold">{counter}</motion.span> / {formatIndex(TOTAL - 1)}
            </div>
            <ViewfinderFrame lock={lock} inset={-14} cornerSize={34}>
              <div className="relative aspect-[5/4] rounded-[28px] overflow-hidden bg-paper-dim">
                {SCENARIOS.map((scenario, index) => (
                  <StackedImage key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} />
                ))}
              </div>
            </ViewfinderFrame>
            <div className="absolute -left-14 -bottom-10 w-[300px] h-[150px] z-40">
              {SCENARIOS.map((scenario, index) => (
                <StackedAlert key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ phone stage */

/** Phones/tablets: one fixed stage. The card never moves; scrolling swaps its photo, alert and copy in place. */
function PinnedCompactSignalLog() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end end"] });
  const lock = useRescanLock(scrollYProgress);
  const progressScale = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const counter = useTransform(scrollYProgress, (p) => formatIndex(Math.min(TOTAL - 1, Math.floor(p * TOTAL))));

  return (
    <div ref={containerRef} style={{ height: `${100 + TOTAL * 55}svh` }} className="relative">
      <div className="sticky top-0 h-[100svh] flex flex-col justify-center">
        <div className="w-full max-w-[520px] mx-auto px-5">
          <div className="flex items-center gap-4 mb-5">
            <span className="font-mono text-[12px] tracking-[0.1em] text-text-faint shrink-0">
              <motion.span className="text-text font-semibold">{counter}</motion.span> / {formatIndex(TOTAL - 1)}
            </span>
            <span className="relative flex-1 h-[2px] rounded-full bg-line overflow-hidden">
              <motion.span style={{ scaleX: progressScale }} className="absolute inset-0 bg-amber origin-left" />
            </span>
          </div>

          <ViewfinderFrame lock={lock} inset={-8} cornerSize={22}>
            <div className="relative aspect-[4/3] max-h-[34svh] w-full rounded-2xl overflow-hidden bg-paper-dim">
              {SCENARIOS.map((scenario, index) => (
                <StackedImage key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} />
              ))}
            </div>
          </ViewfinderFrame>

          <div className="relative z-40 -mt-9 ml-3 h-[166px] w-[300px] max-w-[calc(100%-1.5rem)]">
            {SCENARIOS.map((scenario, index) => (
              <StackedAlert key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} placement="top-0 left-0" />
            ))}
          </div>

          <div className="relative h-[180px]">
            {SCENARIOS.map((scenario, index) => (
              <StackedCopy key={scenario.title} scenario={scenario} index={index} progress={scrollYProgress} compact />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ reduced motion */

function StackedSignalLog() {
  return (
    <ol className="flex flex-col gap-16 max-w-[560px] mx-auto">
      {SCENARIOS.map((scenario, index) => (
        <motion.li
          key={scenario.title}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: DURATION.base, ease: EASE_OUT }}
        >
          <ViewfinderFrame inset={-8} cornerSize={20}>
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-paper-dim">
              <ScenarioVisual scenario={scenario} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            </div>
          </ViewfinderFrame>
          <AlertCard scenario={scenario} className="relative z-40 -mt-12 ml-4 w-[calc(100%-2rem)] max-w-[300px]" />
          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-mono text-[12px] text-text-faint">{formatIndex(index)}</span>
            {scenario.priority && <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-red-text">Most important</span>}
          </div>
          <h3 className="font-display text-[28px] leading-[1.08] font-bold tracking-tight text-text mt-2 mb-3">{scenario.title}</h3>
          <p className="text-[15px] leading-relaxed text-text-dim">{scenario.description}</p>
        </motion.li>
      ))}
    </ol>
  );
}

/* ---------------------------------------------------------------- section */

export function ScenarioSignalLog() {
  const isStorytelling = useScrollStorytelling();
  const isCompactStorytelling = useCompactScrollStorytelling();

  return (
    <section id="use-cases" className="relative bg-paper pt-24 lg:pt-32 pb-24">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-10 lg:mb-4">
          <div className="lg:col-span-7">
            <Eyebrow className="mb-6">Real-life scenarios</Eyebrow>
            <MaskedHeadline
              className="font-display font-bold tracking-tight text-text text-[clamp(28px,8.2vw,40px)] leading-[1.05] md:text-[56px] lg:text-[64px]"
              lines={["You'll wish you had", "*PakLink* before one", "of these happens."]}
            />
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: DURATION.slow, delay: 0.3 }}
            className="lg:col-span-4 lg:col-start-9 text-[16.5px] leading-relaxed text-text-dim lg:pb-3"
          >
            From blocked driveways to emergencies, PakLink helps the right people reach you — without revealing your phone number.
          </motion.p>
        </div>
      </div>

      {isStorytelling ? (
        <PinnedSignalLog />
      ) : isCompactStorytelling ? (
        <PinnedCompactSignalLog />
      ) : (
        <div className="px-5 md:px-8">
          <StackedSignalLog />
        </div>
      )}

      <div className="max-w-[1200px] mx-auto px-5 md:px-8 mt-20 lg:mt-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-t border-line pt-10">
          <p className="font-display text-[22px] md:text-[26px] font-semibold tracking-tight text-text max-w-[460px] leading-snug">
            Every parked vehicle deserves a way to be reached.
          </p>
          <Magnetic>
            <Link href="/pricing" className="btn btn-amber">
              Get your Smart Tag <ArrowRight className="w-4 h-4" />
            </Link>
          </Magnetic>
        </div>
      </div>
    </section>
  );
}
