"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue, type Variants } from "framer-motion";
import { Bell, Camera, Check, ChevronLeft, Lock, MessageSquare } from "lucide-react";
import { useScrollStorytelling } from "@/hooks/use-media-query";
import { Eyebrow, MaskedHeadline } from "./primitives";
import { SmartTagSticker } from "./smart-tag";
import { DURATION, EASE_OUT, useSlotPush, useSlotShift, useSlotVisibility } from "./motion-tokens";

interface Step {
  number: string;
  title: string;
  description: string;
  screen: ReactNode;
}

/* ------------------------------------------------------------ phone screens */

const BRACKET_CORNERS = [
  "top-0 left-0 border-t-[3px] border-l-[3px] rounded-tl-md",
  "top-0 right-0 border-t-[3px] border-r-[3px] rounded-tr-md",
  "bottom-0 left-0 border-b-[3px] border-l-[3px] rounded-bl-md",
  "bottom-0 right-0 border-b-[3px] border-r-[3px] rounded-br-md",
] as const;

/** Close-up through the windshield: the real sticker on tinted glass, with the camera locking onto it. */
function ScanScreen() {
  const prefersReducedMotion = useReducedMotion();
  return (
    <div className="relative h-full overflow-hidden bg-[linear-gradient(165deg,#2B3540_0%,#161C23_48%,#0A0D11_100%)]">
      {/* Ceramic frit dots along the top edge of the glass — the detail that makes it read as a windshield. */}
      <div className="absolute inset-x-0 top-0 h-16 bg-[radial-gradient(circle,rgba(0,0,0,0.85)_1.4px,transparent_1.6px)] [background-size:7px_7px] [mask-image:linear-gradient(to_bottom,black_35%,transparent)]" />
      <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_28%,rgba(255,255,255,0.07)_36%,transparent_44%,transparent_60%,rgba(255,255,255,0.04)_66%,transparent_72%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[26%] bg-gradient-to-t from-black via-black/80 to-transparent" />

      <div className="absolute top-10 inset-x-0 flex justify-center z-10">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/80 bg-black/50 rounded-full px-3 py-1">Camera</span>
      </div>

      <div className="absolute inset-0 flex items-center justify-center pb-16">
        <div className="relative p-3 -rotate-[4deg]">
          <SmartTagSticker width={148} />
          {BRACKET_CORNERS.map((corner) => (
            <motion.span
              key={corner}
              aria-hidden
              initial={prefersReducedMotion ? false : { scale: 1.35, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: DURATION.base, ease: EASE_OUT, delay: 0.15 }}
              className={`absolute w-7 h-7 border-amber ${corner}`}
            />
          ))}
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden
              className="absolute inset-3"
              animate={{ y: ["0%", "100%", "0%"] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
            >
              <span className="absolute inset-x-0 top-0 h-[2px] bg-amber shadow-[0_0_14px_3px_rgba(255,178,56,0.65)]" />
            </motion.span>
          )}
        </div>
      </div>

      <div className="absolute bottom-6 inset-x-4 bg-white rounded-2xl p-3.5 flex items-center gap-3 z-10 shadow-lg">
        <span className="w-9 h-9 rounded-xl bg-black flex items-center justify-center shrink-0">
          <Camera className="w-4 h-4 text-amber" />
        </span>
        <div>
          <p className="text-[12.5px] font-bold text-black leading-tight">PakLink Smart Tag found</p>
          <p className="text-[11px] text-[#565D68]">Tap to contact the owner</p>
        </div>
      </div>
    </div>
  );
}

const ISSUES = ["Blocking a driveway", "Lights left on", "Damage to vehicle", "Something else"];

function SelectScreen() {
  return (
    <div className="h-full bg-paper flex flex-col px-4 pt-10 pb-5">
      <div className="flex items-center gap-2 mb-5 text-text-dim">
        <ChevronLeft className="w-4 h-4" />
        <span className="font-mono text-[10px] uppercase tracking-[0.1em]">Contact owner</span>
      </div>
      <p className="font-display text-[22px] font-bold leading-tight text-text mb-4">What&apos;s wrong?</p>
      <div className="flex flex-col gap-2">
        {ISSUES.map((issue, i) => {
          const selected = i === 0;
          return (
            <div
              key={issue}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[12.5px] font-semibold ${
                selected ? "border-amber-deep bg-amber-500/10 text-text" : "border-line bg-card text-text-dim"
              }`}
            >
              <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${selected ? "bg-amber-deep" : "border border-line"}`}>
                {selected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
              </span>
              {issue}
            </div>
          );
        })}
      </div>
      <div className="mt-3 rounded-xl border border-line bg-card px-3 py-2.5 text-[12px] text-text-faint">Add a note (optional)</div>
      <div className="mt-auto">
        <div className="w-full rounded-xl bg-amber text-amber-ink font-bold text-[13px] py-3 text-center">Send alert</div>
        <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[10.5px] text-text-faint">
          <Lock className="w-3 h-3" /> Your number stays hidden
        </p>
      </div>
    </div>
  );
}

function NotifyScreen() {
  return (
    <div className="relative h-full overflow-hidden bg-[#12151A] text-white flex flex-col items-center px-4 pt-14">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,178,56,0.22),transparent_60%)]" />
      <p className="relative font-mono text-[11px] tracking-[0.1em] text-white/60">Tuesday</p>
      <p className="relative font-display text-[64px] font-semibold leading-none tracking-tight mb-8">9:41</p>
      <div className="relative w-full bg-white/[0.08] border border-white/10 rounded-2xl p-3.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-white/70">
            <span className="w-4 h-4 rounded-[5px] bg-amber flex items-center justify-center">
              <Bell className="w-2.5 h-2.5 text-[#12151A]" />
            </span>
            PakLink
          </span>
          <span className="text-[10px] text-white/50">now</span>
        </div>
        <p className="text-[12.5px] font-semibold leading-snug">Your car is blocking a driveway.</p>
        <p className="text-[11.5px] text-white/65 leading-snug">Someone is waiting to get out.</p>
      </div>
      <div className="relative w-full grid grid-cols-2 gap-2 mt-2">
        <div className="rounded-xl bg-amber text-[#3A2900] text-[11.5px] font-bold py-2.5 text-center">On my way</div>
        <div className="rounded-xl bg-white/[0.08] border border-white/10 text-[11.5px] font-semibold py-2.5 text-center flex items-center justify-center gap-1.5">
          <MessageSquare className="w-3 h-3" /> Reply
        </div>
      </div>
      <span className="relative mt-auto mb-6 rounded-full px-3 py-1 text-[11px] font-semibold text-green bg-white/[0.06] border border-white/10">0 phone numbers exchanged</span>
    </div>
  );
}

const STEPS: Step[] = [
  {
    number: "01",
    title: "Point your camera at the tag",
    description: "Open your phone camera and scan the Smart Tag on the windshield. No app needed.",
    screen: <ScanScreen />,
  },
  {
    number: "02",
    title: "Choose what's wrong",
    description: "Select the issue and add a quick note if needed. It's fast and simple.",
    screen: <SelectScreen />,
  },
  {
    number: "03",
    title: "Owner is notified instantly",
    description: "The owner gets your message right away — privately and anonymously.",
    screen: <NotifyScreen />,
  },
];

const TOTAL = STEPS.length;

function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="phone-shell !w-[290px] !h-[590px] shrink-0">
      <div className="phone-screen relative">{children}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- desktop */

interface SlotProps {
  step: Step;
  index: number;
  progress: MotionValue<number>;
}

function StepRow({ step, index, progress }: SlotProps) {
  const visibility = useSlotVisibility(progress, index, TOTAL);
  const opacity = useTransform(visibility, [0, 1], [0.28, 1]);
  const x = useTransform(visibility, [0, 1], [0, 14]);
  const barScale = useTransform(visibility, [0, 1], [0, 1]);
  return (
    <motion.li style={{ opacity }} className="relative py-6 border-t border-line first:border-t-0">
      <motion.span style={{ scaleY: barScale }} className="absolute left-0 top-6 bottom-6 w-[3px] rounded-full bg-amber origin-top" />
      <motion.div style={{ x }}>
        <span className="font-mono text-[12px] tracking-[0.1em] text-amber-text">{step.number}</span>
        <h3 className="font-display text-[28px] font-bold leading-tight tracking-tight text-text mt-1.5 mb-2">{step.title}</h3>
        <p className="text-[15.5px] leading-relaxed text-text-dim max-w-[400px]">{step.description}</p>
      </motion.div>
    </motion.li>
  );
}

function StepScreen({ step, index, progress }: SlotProps) {
  const { x, shade } = useSlotPush(progress, index, TOTAL);
  return (
    <motion.div style={{ x }} className="absolute inset-0 isolate shadow-[-12px_0_30px_rgba(0,0,0,0.25)]">
      {step.screen}
      <motion.div aria-hidden style={{ opacity: shade }} className="absolute inset-0 bg-black pointer-events-none" />
    </motion.div>
  );
}

function GhostNumber({ step, index, progress }: SlotProps) {
  const visibility = useSlotVisibility(progress, index, TOTAL);
  const y = useSlotShift(progress, index, TOTAL, 48);
  return (
    <motion.span
      aria-hidden
      style={{ opacity: visibility, y }}
      className="absolute inset-0 flex items-center justify-center font-display font-bold text-[300px] leading-none text-transparent [-webkit-text-stroke:1.5px_var(--line)] select-none"
    >
      {step.number}
    </motion.span>
  );
}

function PinnedWalkthrough() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start start", "end end"] });
  const phoneRotate = useTransform(scrollYProgress, [0, 0.5, 1], [-4, 0, 4]);

  return (
    <div ref={containerRef} style={{ height: `${100 + TOTAL * 75}vh` }} className="relative">
      <div className="sticky top-0 h-screen flex items-center">
        <div className="max-w-[1200px] w-full mx-auto px-8 grid grid-cols-12 gap-12 items-center">
          <div className="col-span-6">
            <Eyebrow className="mb-6">How it works</Eyebrow>
            <MaskedHeadline
              className="font-display font-bold tracking-tight text-text text-[52px] leading-[1.02] mb-8"
              lines={["From scan to alert", "in under *90 seconds.*"]}
            />
            <ol>
              {STEPS.map((step, index) => (
                <StepRow key={step.number} step={step} index={index} progress={scrollYProgress} />
              ))}
            </ol>
          </div>

          <div className="col-span-6 relative flex items-center justify-center h-[640px]">
            {STEPS.map((step, index) => (
              <GhostNumber key={step.number} step={step} index={index} progress={scrollYProgress} />
            ))}
            <motion.div style={{ rotate: phoneRotate }} className="relative">
              <PhoneFrame>
                {STEPS.map((step, index) => (
                  <StepScreen key={step.number} step={step} index={index} progress={scrollYProgress} />
                ))}
              </PhoneFrame>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- mobile / reduced */

const screenPush: Variants = {
  enter: (direction: number) => ({ x: direction > 0 ? "100%" : "-28%", zIndex: direction > 0 ? 2 : 0 }),
  center: { x: "0%", zIndex: 1, transition: { duration: DURATION.base, ease: EASE_OUT } },
  exit: (direction: number) => ({
    x: direction > 0 ? "-28%" : "100%",
    zIndex: direction > 0 ? 0 : 2,
    transition: { duration: DURATION.base, ease: EASE_OUT },
  }),
};

function TappableWalkthrough() {
  const [{ activeIndex, direction }, setNavigation] = useState({ activeIndex: 0, direction: 1 });
  const tabsId = useId();
  const activeStep = STEPS[activeIndex];
  if (!activeStep) return null;

  const goTo = (index: number) => {
    if (index === activeIndex) return;
    setNavigation({ activeIndex: index, direction: index > activeIndex ? 1 : -1 });
  };

  return (
    <div className="max-w-[560px] mx-auto px-5">
      <Eyebrow className="mb-5">How it works</Eyebrow>
      <MaskedHeadline
        className="font-display font-bold tracking-tight text-text text-[clamp(28px,8.2vw,40px)] md:text-[44px] leading-[1.05] mb-8"
        lines={["From scan to alert", "in under *90 seconds.*"]}
      />

      <div role="tablist" aria-label="How it works steps" className="grid grid-cols-3 gap-1 p-1 mb-6 rounded-2xl border border-line bg-paper">
        {STEPS.map((step, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={step.number}
              role="tab"
              id={`${tabsId}-tab-${index}`}
              aria-selected={isActive}
              aria-controls={`${tabsId}-panel`}
              onClick={() => goTo(index)}
              className={`relative z-10 rounded-xl py-3 font-mono text-[13px] transition-colors duration-300 ${
                isActive ? "text-on-ink" : "text-text-dim"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="walkthrough-tab-thumb"
                  transition={{ duration: DURATION.base, ease: EASE_OUT }}
                  className="absolute inset-0 -z-10 rounded-xl bg-ink"
                />
              )}
              {step.number}
            </button>
          );
        })}
      </div>

      <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-tab-${activeIndex}`}>
        <div className="min-h-[124px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeStep.number}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: DURATION.fast, ease: EASE_OUT }}
            >
              <h3 className="font-display text-[24px] font-bold leading-tight tracking-tight text-text mb-2">{activeStep.title}</h3>
              <p className="text-[15px] leading-relaxed text-text-dim">{activeStep.description}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* The phone stays put; only its screen changes — like using the real thing. */}
        <div className="flex justify-center mt-6">
          <PhoneFrame>
            <AnimatePresence initial={false} custom={direction}>
              <motion.div
                key={activeStep.number}
                custom={direction}
                variants={screenPush}
                initial="enter"
                animate="center"
                exit="exit"
                className="absolute inset-0 isolate"
              >
                {activeStep.screen}
              </motion.div>
            </AnimatePresence>
          </PhoneFrame>
        </div>
      </div>

      <button
        type="button"
        onClick={() => goTo((activeIndex + 1) % TOTAL)}
        className="btn btn-ghost w-full mt-8"
      >
        {activeIndex < TOTAL - 1 ? "Next step" : "See it again"}
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- section */

export function HowItWorksWalkthrough() {
  const isStorytelling = useScrollStorytelling();

  return (
    <section id="how-it-works" className="relative bg-card py-24 lg:py-0 border-y border-line-soft">
      {isStorytelling ? <PinnedWalkthrough /> : <TappableWalkthrough />}
    </section>
  );
}
