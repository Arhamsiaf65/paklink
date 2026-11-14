"use client";

import type { ReactNode } from "react";
import { AlertOutlined, BulbOutlined, CarOutlined, ExperimentOutlined } from "@ant-design/icons";
import { Reveal } from "@/components/motion/reveal";
import { SectionIntro } from "@/components/marketing/section-intro";

interface Scenario {
  image: string;
  icon: ReactNode;
  title: string;
  description: string;
}

const SCENARIOS: Scenario[] = [
  { image: "/block-driveway.jpg", icon: <CarOutlined />, title: "Blocked vehicle", description: "Someone needs to leave but your car is in the way. They scan and you're notified straight away." },
  { image: "/hit-parked-car.jpg", icon: <AlertOutlined />, title: "Someone hit your car", description: "A responsible driver can report the damage and own up, without hunting for your number." },
  { image: "/fog-lights.png", icon: <BulbOutlined />, title: "Lights left on", description: "A passer-by warns you that your headlights are on before the battery drains." },
  { image: "/petrol-leaking.jpg", icon: <ExperimentOutlined />, title: "Fuel or fluid leak", description: "Someone spots a leak under your car and flags it before it becomes a bigger problem." },
];

/** Four everyday situations as equal, tidy cards: photo, teal icon chip, title and one sentence. */
export function HomeUseCases() {
  return (
    <section id="use-cases" className="scroll-mt-20 bg-paper py-16 md:py-24">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6">
        <Reveal>
          <SectionIntro align="center" className="max-w-3xl" eyebrow="Common Situations" title={<>Stay connected, <span className="text-brand-accent">in any situation.</span></>} subtitle="From crowded parking lots to busy events, PakLink keeps you informed." />
        </Reveal>

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SCENARIOS.map((scenario, index) => (
            <Reveal key={scenario.title} delay={index * 0.08}>
              <li className="h-full list-none">
                <article className="group flex h-full flex-col rounded-[28px] border border-line bg-card p-3 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg">
                  <div className="relative overflow-hidden rounded-[20px]">
                    <img src={scenario.image} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <span className="photo-card-scrim absolute inset-0" aria-hidden="true" />
                  </div>
                  <div className="flex flex-1 flex-col px-3 pb-4 pt-0">
                    <span className="relative -mt-7 mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-fill text-xl text-brand-ink shadow-lg ring-4 ring-[var(--card)]" aria-hidden="true">
                      {scenario.icon}
                    </span>
                    <h3 className="text-lg font-bold text-text">{scenario.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-text-dim">{scenario.description}</p>
                  </div>
                </article>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
