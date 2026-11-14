"use client";

import { useState, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  Globe,
  MessageSquare,
  Pause,
  Phone,
  Play,
  Shield,
  Smartphone,
  User,
  Zap,
} from "lucide-react";
import { Eyebrow, MaskedHeadline } from "./primitives";
import { DURATION, EASE_OUT } from "./motion-tokens";

/* ------------------------------------------------------------ tile shell */

/** The scan-bracket motif on hover: hovering a feature "scans" it. CSS-only, no JS per frame. */
function HoverBrackets() {
  const base = "absolute w-5 h-5 border-amber opacity-0 transition-all duration-300 ease-out group-hover:opacity-100 group-focus-within:opacity-100";
  return (
    <span aria-hidden className="pointer-events-none absolute inset-3">
      <span className={`${base} top-0 left-0 border-t-[2.5px] border-l-[2.5px] -translate-x-2 -translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0`} />
      <span className={`${base} top-0 right-0 border-t-[2.5px] border-r-[2.5px] translate-x-2 -translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0`} />
      <span className={`${base} bottom-0 left-0 border-b-[2.5px] border-l-[2.5px] -translate-x-2 translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0`} />
      <span className={`${base} bottom-0 right-0 border-b-[2.5px] border-r-[2.5px] translate-x-2 translate-y-2 group-hover:translate-x-0 group-hover:translate-y-0`} />
    </span>
  );
}

interface TileProps {
  children: ReactNode;
  className?: string;
  tone?: "card" | "ink";
  order: number;
}

const tileReveal: Variants = {
  hidden: { clipPath: "inset(100% 0% 0% 0% round 24px)" },
  visible: (order: number) => ({
    clipPath: "inset(0% 0% 0% 0% round 24px)",
    transition: { duration: DURATION.slow, delay: order * 0.06, ease: EASE_OUT },
  }),
};

function Tile({ children, className, tone = "card", order }: TileProps) {
  const toneClass = tone === "ink" ? "bg-ink text-on-ink border-transparent" : "bg-card text-text border-line";
  // The viewport trigger sits on an unclipped wrapper: a fully clip-pathed element
  // never registers as intersecting, so it could never reveal itself.
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.25 }}
      className={`flex ${className ?? ""}`}
    >
      <motion.article
        variants={tileReveal}
        custom={order}
        className={`group relative overflow-hidden rounded-[24px] border p-6 lg:p-7 flex flex-col w-full ${toneClass}`}
      >
        <HoverBrackets />
        {children}
      </motion.article>
    </motion.div>
  );
}

function TileCopy({ title, description, onInk = false }: { title: string; description: string; onInk?: boolean }) {
  return (
    <div className="mt-auto pt-6">
      <h3 className="font-display text-[20px] lg:text-[22px] font-bold tracking-tight leading-tight mb-1.5">{title}</h3>
      <p className={`text-[14px] leading-relaxed max-w-[420px] ${onInk ? "text-on-ink-dim" : "text-text-dim"}`}>{description}</p>
    </div>
  );
}

/* ------------------------------------------------------------ tile visuals */

function RelayNode({ icon, label, caption, highlight = false }: { icon: ReactNode; label: string; caption: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2.5 relative z-10">
      <span
        className={`w-14 h-14 lg:w-16 lg:h-16 rounded-2xl flex items-center justify-center ${
          highlight ? "bg-amber text-amber-ink shadow-[0_0_0_6px_rgba(255,178,56,0.18)]" : "bg-[color:var(--ink-soft)] border border-[color:var(--ink-line)]"
        }`}
      >
        {icon}
      </span>
      <span className="text-[12px] sm:text-[13px] font-semibold whitespace-nowrap">{label}</span>
      <span className="hidden sm:block font-mono text-[10.5px] tracking-[0.06em] text-on-ink-dim whitespace-nowrap">{caption}</span>
    </div>
  );
}

function RelayLine({ reverse = false }: { reverse?: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <div className="relative flex-1 h-[2px] overflow-visible -mt-[26px] sm:-mt-[52px] mx-1 lg:mx-3 bg-[repeating-linear-gradient(90deg,rgba(255,178,56,0.45)_0_6px,transparent_6px_12px)]">
      {!prefersReducedMotion && (
        <motion.span
          aria-hidden
          className="absolute inset-0"
          initial={{ x: reverse ? "0%" : "-100%", opacity: 0 }}
          whileInView={{ x: reverse ? ["0%", "-100%"] : ["-100%", "0%"], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut", delay: reverse ? 0.8 : 0 }}
        >
          <span className="absolute right-0 top-1/2 -mt-[4px] -mr-1 w-2 h-2 rounded-full bg-amber shadow-[0_0_10px_2px_rgba(255,178,56,0.7)]" />
        </motion.span>
      )}
    </div>
  );
}

function RelayDiagram() {
  return (
    <div className="flex-1 flex items-center justify-between py-6 lg:py-8">
      <RelayNode icon={<User className="w-6 h-6" />} label="Reporter" caption="+92 3•• •••• •••" />
      <RelayLine />
      <RelayNode icon={<Shield className="w-7 h-7" />} label="PakLink relay" caption="numbers stripped" highlight />
      <RelayLine reverse />
      <RelayNode icon={<User className="w-6 h-6" />} label="Owner" caption="+92 3•• •••• •••" />
    </div>
  );
}

const CHANNELS = [
  { label: "SMS", icon: MessageSquare },
  { label: "Push", icon: Bell },
  { label: "Call", icon: Phone },
];

function ChannelStat() {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <p className="font-display text-[56px] lg:text-[64px] font-bold leading-none tracking-tight">
          &lt;&thinsp;90<span className="text-amber-display">s</span>
        </p>
        <p className="font-mono text-[12px] uppercase tracking-[0.1em] text-text-faint mt-2">Average alert delivery</p>
      </div>
      <div className="flex flex-col gap-1.5">
        {CHANNELS.map(({ label, icon: Icon }) => (
          <span key={label} className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-[12px] font-semibold text-text-dim">
            <Icon className="w-3.5 h-3.5 text-amber-deep" /> {label}
          </span>
        ))}
      </div>
    </div>
  );
}

const FLEET = [
  { plate: "Van · 014", status: "Alert resolved", tone: "bg-green-500/15 text-green-text" },
  { plate: "Truck · 102", status: "Owner notified", tone: "bg-amber-500/15 text-amber-text" },
  { plate: "Car · 237", status: "No issues", tone: "bg-line-soft text-text-dim" },
];

function FleetList() {
  return (
    <ul className="flex flex-col divide-y divide-line-soft rounded-2xl border border-line bg-paper px-4">
      {FLEET.map((vehicle) => (
        <li key={vehicle.plate} className="flex items-center justify-between py-2.5">
          <span className="font-mono text-[12.5px] text-text">{vehicle.plate}</span>
          <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${vehicle.tone}`}>{vehicle.status}</span>
        </li>
      ))}
    </ul>
  );
}

const USE_CASES = ["Parking", "Emergencies", "Deliveries", "Fleet vehicles", "Events", "Residential societies", "Hospitals", "Offices"];

function UseCaseMarquee() {
  const [isPaused, setIsPaused] = useState(false);
  const row = [...USE_CASES, ...USE_CASES];
  return (
    <div className="relative">
      {/* Screen readers get the list once; the moving, duplicated strip is visual only. */}
      <ul className="sr-only">
        {USE_CASES.map((useCase) => (
          <li key={useCase}>{useCase}</li>
        ))}
      </ul>
      <div
        aria-hidden="true"
        className="overflow-hidden -mx-6 lg:-mx-7 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]"
      >
        <div className="marquee-track flex gap-2 w-max" data-paused={isPaused}>
          {row.map((useCase, i) => (
            <span key={`${useCase}-${i}`} className="shrink-0 rounded-full border border-line bg-paper px-3.5 py-1.5 text-[13px] font-semibold text-text-dim">
              {useCase}
            </span>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setIsPaused((paused) => !paused)}
        aria-pressed={isPaused}
        aria-label={isPaused ? "Play use-case animation" : "Pause use-case animation"}
        className="motion-reduce:hidden absolute right-0 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-card text-text-dim shadow-sm transition-colors hover:text-text"
      >
        {isPaused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
      </button>
    </div>
  );
}

function IconBadge({ children, tone = "amber" }: { children: ReactNode; tone?: "amber" | "red" }) {
  const toneClass = tone === "red" ? "bg-red-500/10 text-red" : "bg-amber-500/15 text-amber-deep";
  return <span className={`w-11 h-11 rounded-xl flex items-center justify-center ${toneClass}`}>{children}</span>;
}

/* ------------------------------------------------------------ section */

const TRUST_POINTS = [
  { title: "100% Private", caption: "Your data stays safe.", icon: Shield },
  { title: "Works Anywhere", caption: "Just scan & connect.", icon: Zap },
  { title: "No Monthly Fees", caption: "Pay once and use forever.", icon: CheckCircle2 },
  { title: "For Everyone", caption: "Perfect for all vehicles.", icon: Globe },
];

export function FeaturesBento() {
  return (
    <section id="features" className="bg-paper py-24 lg:py-32">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12 lg:mb-16">
          <div className="lg:col-span-7">
            <Eyebrow className="mb-6">Everything your Smart Tag can do</Eyebrow>
            <MaskedHeadline
              className="font-display font-bold tracking-tight text-text text-[clamp(28px,8.2vw,40px)] leading-[1.05] md:text-[56px]"
              lines={["Powerful features.", "*All in one Smart Tag.*"]}
            />
          </div>
          <p className="lg:col-span-4 lg:col-start-9 text-[16.5px] leading-relaxed text-text-dim lg:pb-2">
            PakLink gives you everything you need to stay connected, protected and in control.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 lg:auto-rows-[minmax(220px,auto)] gap-4">
          <Tile tone="ink" order={0} className="sm:col-span-2 lg:col-span-7 lg:row-span-2 min-h-[380px]">
            <span className="font-mono text-[12px] uppercase tracking-[0.12em] text-amber-on-ink">The core idea</span>
            <RelayDiagram />
            <TileCopy onInk title="Anonymous Contact" description="Reach the owner without revealing either phone number. PakLink relays the message — neither side ever sees the other's number." />
          </Tile>

          <Tile order={1} className="sm:col-span-2 lg:col-span-5">
            <ChannelStat />
            <TileCopy title="Instant Alerts" description="Notify drivers in seconds through SMS, push notifications, and calls." />
          </Tile>

          <Tile order={2} className="lg:col-span-5">
            <div className="flex items-center gap-3">
              <IconBadge><Smartphone className="w-5 h-5" /></IconBadge>
              <span className="text-text-faint">→</span>
              <IconBadge><Camera className="w-5 h-5" /></IconBadge>
            </div>
            <TileCopy title="No App Needed" description="Anyone can scan the QR using their phone camera." />
          </Tile>

          <Tile order={3} className="lg:col-span-4">
            <span className="relative w-11 h-11">
              <span className="absolute inset-0 rounded-xl bg-red-500/20 motion-safe:animate-ping" />
              <span className="relative w-11 h-11 rounded-xl bg-red-500/10 text-red flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </span>
            </span>
            <TileCopy title="Emergency Mode" description="Quickly notify emergency contacts during an accident." />
          </Tile>

          <Tile order={4} className="lg:col-span-4">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[12px] rounded-lg border border-line px-2.5 py-1.5 text-text">TAG · A7F2</span>
              <span className="w-6 h-[1.5px] bg-line" />
              <BadgeCheck className="w-6 h-6 text-green" />
            </div>
            <TileCopy title="Vehicle Identity" description="Each Smart Tag is securely linked to its registered owner." />
          </Tile>

          <Tile order={5} className="lg:col-span-4">
            <IconBadge><Globe className="w-5 h-5" /></IconBadge>
            <TileCopy title="Works Anywhere" description="No special hardware required — just a QR code and an internet connection." />
          </Tile>

          <Tile order={6} className="sm:col-span-2 lg:col-span-7">
            <div className="grid md:grid-cols-2 gap-6 h-full">
              <div className="flex flex-col">
                <IconBadge><Building2 className="w-5 h-5" /></IconBadge>
                <TileCopy title="Fleet & Business Ready" description="Manage hundreds of vehicles from one dashboard." />
              </div>
              <div className="self-center">
                <FleetList />
              </div>
            </div>
          </Tile>

          <Tile order={7} className="sm:col-span-2 lg:col-span-5">
            <UseCaseMarquee />
            <TileCopy title="One Tag. Unlimited Use Cases." description="Parking, emergencies, deliveries, fleet vehicles, and much more." />
          </Tile>
        </div>

        <ul className="mt-12 grid grid-cols-2 lg:grid-cols-4 border-t border-line">
          {TRUST_POINTS.map(({ title, caption, icon: Icon }, i) => (
            <motion.li
              key={title}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: DURATION.base, delay: i * 0.08 }}
              className="flex items-start gap-3 pt-6 pb-2 pr-4 lg:border-r lg:last:border-r-0 border-line lg:pl-6 lg:first:pl-0"
            >
              <Icon className="w-5 h-5 text-amber-deep mt-0.5 shrink-0" />
              <span>
                <span className="block text-[14px] font-bold text-text">{title}</span>
                <span className="block text-[13px] text-text-dim">{caption}</span>
              </span>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
