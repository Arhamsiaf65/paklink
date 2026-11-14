"use client";

import { motion } from "framer-motion";
import { ArrowRight, HeartPulse, CarFront, ShieldAlert, Lightbulb, Fuel, Package } from "lucide-react";
import { TiltCard } from "@/components/motion/tilt-card";

const scenarios = [
  {
    title: "Blocked Vehicle",
    description: "Someone needs to leave, but your car is in the way. They scan your tag and you're notified instantly.",
    icon: CarFront,
    image: "/block-driveway.jpg",
  },
  {
    title: "Someone Hit Your Car",
    description: "A responsible driver wants to report the damage and take responsibility — no hunting for your number.",
    icon: ShieldAlert,
    image: "/hit-parked-car.jpg",
  },
  {
    title: "Lights Left On",
    description: "Headlights or fog lights still on. A passerby warns you before your battery drains.",
    icon: Lightbulb,
    image: "/fog-lights.png",
  },
  {
    title: "Fuel or Fluid Leak",
    description: "Someone notices something leaking from your vehicle and flags it before it becomes a bigger problem.",
    icon: Fuel,
    image: "/petrol-leaking.jpg",
  },
  {
    title: "Something Left Behind",
    description: "A bag, a wallet, keys — someone can let you know what they found without ever meeting in person.",
    icon: Package,
    image: null,
  },
];

export function ScenarioCards() {
  return (
    <section className="w-full py-24 bg-gray-50 dark:bg-[#0B0D11] relative overflow-hidden transition-colors duration-300">
      <div className="max-w-[1200px] mx-auto px-4 md:px-8">

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex flex-col items-center text-center mb-16"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-amber-500/20 text-amber-600 dark:text-amber-500 text-[11px] font-bold tracking-widest uppercase mb-6 bg-amber-500/5 dark:bg-black/40">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(255,178,56,0.8)]"></span>
            Real-Life Scenarios
          </div>
          <h2 className="text-4xl md:text-[52px] font-display font-bold text-gray-900 dark:text-white mb-6 leading-[1.1] max-w-3xl">
            You'll wish you had<br />
            <span className="text-amber-500">PakLink</span> before one of<br />
            these happens.
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-lg md:text-xl max-w-[600px] mx-auto leading-relaxed">
            From blocked driveways to emergencies, PakLink helps the right people reach you — without revealing your phone number.
          </p>
        </motion.div>

        {/* Featured scenario — the one that matters most */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-6"
        >
          <TiltCard maxTilt={3} className="rounded-[32px]">
            <div className="bg-ink text-on-ink rounded-[32px] flex flex-col md:flex-row items-stretch relative overflow-hidden">
              <div className="flex-1 p-10 md:p-14 flex flex-col justify-center relative z-10">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-[100px] pointer-events-none -z-10" />
                <div className="w-16 h-16 rounded-2xl bg-amber-500/15 flex items-center justify-center mb-6">
                  <HeartPulse className="w-8 h-8 text-amber-500" />
                </div>
                <span className="text-amber-500 text-[11px] font-bold tracking-widest uppercase">Most Important</span>
                <h3 className="text-2xl md:text-3xl font-display font-bold mt-2 mb-3 leading-tight">
                  When Someone You Love Is Driving
                </h3>
                <p className="text-on-ink-dim text-[15px] leading-relaxed max-w-xl">
                  Whether it's your spouse, parents, or children — anyone nearby can instantly notify you in an emergency, no phone number shared, no delay.
                </p>
              </div>
              <div className="md:w-[42%] min-h-[260px] relative overflow-hidden">
                <img src="/got-accident.png" alt="Family Emergency" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-r from-ink via-transparent to-transparent hidden md:block" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent md:hidden" />
              </div>
            </div>
          </TiltCard>
        </motion.div>

        {/* Scenario grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scenarios.map((scenario, i) => {
            const Icon = scenario.icon;
            return (
              <motion.div
                key={scenario.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="h-full"
              >
                {scenario.image ? (
                  <TiltCard maxTilt={5} className="bg-card border border-line rounded-2xl overflow-hidden h-full flex flex-col shadow-sm">
                    <div className="h-36 relative overflow-hidden shrink-0">
                      <img src={scenario.image} alt={scenario.title} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-card to-transparent" />
                    </div>
                    <div className="relative px-5 pb-5 flex-1 flex flex-col">
                      <div className="absolute -top-5 left-5 w-10 h-10 rounded-full border border-amber-500/20 bg-card flex items-center justify-center shadow-md">
                        <Icon className="w-5 h-5 text-amber-500" />
                      </div>
                      <h4 className="mt-6 text-[15.5px] font-bold text-ink mb-1.5">{scenario.title}</h4>
                      <p className="text-[13.5px] text-text-dim leading-relaxed">{scenario.description}</p>
                    </div>
                  </TiltCard>
                ) : (
                  <TiltCard maxTilt={5} className="uc-card h-full">
                    <div className="uc-icon bg-amber-500/10">
                      <Icon className="w-5 h-5 text-amber-500" />
                    </div>
                    <h4>{scenario.title}</h4>
                    <p>{scenario.description}</p>
                  </TiltCard>
                )}
              </motion.div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-16 flex flex-col md:flex-row items-center justify-center gap-6"
        >
          <div className="flex items-center gap-3 text-gray-400 font-medium">
            <ShieldAlert className="w-6 h-6 text-amber-500" />
            <span>Every parked vehicle deserves<br className="hidden md:block" /> a way to be reached.</span>
          </div>
          <button className="bg-amber-500 hover:bg-amber-600 text-[#111] font-bold py-3.5 px-8 rounded-full shadow-lg transition-all hover:scale-105 active:scale-95 flex items-center gap-2">
            Get Your Smart Tag <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>

      </div>
    </section>
  );
}
