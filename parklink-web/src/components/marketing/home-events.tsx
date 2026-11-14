"use client";

import { motion } from "framer-motion";
import { ArrowRightOutlined, CheckCircleFilled, ClockCircleFilled } from "@ant-design/icons";
import { Reveal } from "@/components/motion/reveal";
import { SectionIntro } from "@/components/marketing/section-intro";
import { LinkButton } from "@/components/ui/link-button";

/** Illustrative figures and plates (not real vehicles) for the gate preview. */
const EXAMPLE_STATS = [
  { label: "Checked in", value: "128" },
  { label: "Expected", value: "200" },
  { label: "Incidents", value: "0" },
];

const EXAMPLE_CHECK_INS: { plate: string; who: string; gate: string; status: "in" | "waiting" }[] = [
  { plate: "LEA 1234", who: "Guest", gate: "Space A-1-01", status: "in" },
  { plate: "ISB 5678", who: "Speaker", gate: "Space A-1-02", status: "in" },
  { plate: "LHR 9012", who: "Guest", gate: "At the gate", status: "waiting" },
];

const ROW_VARIANTS = { hidden: { opacity: 0, x: 24 }, visible: { opacity: 1, x: 0 } };

/** Licence-plate style chip. */
function Plate({ value }: { value: string }) {
  return <span className="rounded-md border-2 border-text bg-card px-2.5 py-1 font-mono text-sm font-bold tracking-widest text-text">{value}</span>;
}

/** Event gate dashboard preview: live header, headline numbers, a capacity bar and rows that tick in. */
function GatePreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-4 rounded-[44px] bg-gradient-to-br from-brand-mint to-transparent opacity-70" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-[32px] border border-line bg-card shadow-lg">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <p className="flex items-center gap-2.5 font-bold text-text">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="live-dot absolute inset-0 rounded-full bg-green" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-green" />
            </span>
            Gate check-in · Live
          </p>
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-text">Example</span>
        </div>

        <div className="space-y-5 p-6">
          <dl className="grid grid-cols-3 gap-3">
            {EXAMPLE_STATS.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-line bg-paper-dim px-4 py-3">
                <dd className="text-2xl font-extrabold text-text">{stat.value}</dd>
                <dt className="text-xs text-text-dim">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <div>
            <div className="mb-2 flex justify-between text-xs font-medium text-text-dim">
              <span>Spaces taken</span>
              <span>64%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full border border-line bg-paper-dim" role="presentation">
              <motion.div className="h-full rounded-full bg-brand-fill" initial={{ width: 0 }} whileInView={{ width: "64%" }} viewport={{ once: true }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }} />
            </div>
          </div>

          <motion.ul className="space-y-3" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }} variants={{ visible: { transition: { staggerChildren: 0.3, delayChildren: 0.3 } } }}>
            {EXAMPLE_CHECK_INS.map((row) => (
              <motion.li key={row.plate} className="flex items-center gap-4 rounded-2xl border border-line bg-card px-4 py-3 shadow-sm" variants={ROW_VARIANTS} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
                <Plate value={row.plate} />
                <span className="min-w-0 flex-1 text-sm leading-tight">
                  <span className="block font-semibold text-text">{row.who}</span>
                  <span className="text-xs text-text-dim">{row.gate}</span>
                </span>
                {row.status === "in" ? (
                  <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-text">
                    <CheckCircleFilled aria-hidden="true" /> Checked in
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 rounded-full bg-paper-dim px-3 py-1 text-xs font-semibold text-text-dim">
                    <ClockCircleFilled aria-hidden="true" /> Arriving
                  </span>
                )}
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </div>
    </div>
  );
}

/** Band for event organisers and venues, linking to the event parking page. */
export function HomeEvents() {
  return (
    <section className="bg-paper py-16 md:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-4 md:grid-cols-2 md:px-6">
        <Reveal>
          <SectionIntro
            eyebrow="For Events & Venues"
            title={<>Parking without <span className="text-brand-accent">the chaos.</span></>}
            subtitle="Register guests' cars with one QR code, check them in at the gate with a plate photo, and reach any driver in seconds."
          />
          <LinkButton href="/events" size="large" icon={<ArrowRightOutlined />} iconPlacement="end" className="!mt-8 !h-14 !px-8 !text-base">
            Event Parking
          </LinkButton>
        </Reveal>
        <Reveal delay={0.15}>
          <GatePreview />
        </Reveal>
      </div>
    </section>
  );
}
