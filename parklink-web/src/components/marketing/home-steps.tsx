"use client";

import type { ReactNode } from "react";
import { ArrowRightOutlined, BellOutlined, MessageOutlined, ScanOutlined } from "@ant-design/icons";
import { Reveal } from "@/components/motion/reveal";
import { SectionIntro } from "@/components/marketing/section-intro";

const STEPS: { icon: ReactNode; title: string; description: string }[] = [
  { icon: <ScanOutlined />, title: "Scan the sticker", description: "Anyone points their phone camera at the PakLink sticker on the windscreen. No app needed." },
  { icon: <MessageOutlined />, title: "Choose what's wrong", description: "They pick the problem, such as a blocked car or lights left on, and can add a short note." },
  { icon: <BellOutlined />, title: "The owner is told", description: "You get an instant alert and can reply or call back without either side seeing a number." },
];

/** "Three steps" section: solid teal icon tiles joined by arrows, rising in one after another. */
export function HomeSteps() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-paper py-16 md:py-24">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6">
        <Reveal>
          <SectionIntro align="center" eyebrow="How it Works" title={<>Three steps. <span className="text-brand-accent">Under a minute.</span></>} subtitle="From a stranger's phone to yours, without exchanging numbers." />
        </Reveal>

        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.12}>
              <li className="group relative h-full list-none">
                <article className="relative h-full overflow-hidden rounded-[32px] border border-line bg-gradient-to-b from-primary-soft to-card p-8 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-lg">
                  <span className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-brand-mint opacity-60 transition-transform duration-500 group-hover:scale-125" aria-hidden="true" />
                  <div className="relative flex items-center justify-between">
                    <span className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-brand-fill text-[28px] text-brand-ink shadow-lg transition-transform duration-300 group-hover:rotate-[-6deg]" aria-hidden="true">
                      {step.icon}
                    </span>
                    <span className="rounded-full bg-card px-3.5 py-1.5 text-xs font-bold tracking-wider text-primary-text shadow-sm">STEP {index + 1}</span>
                  </div>
                  <h3 className="relative mt-8 text-[22px] font-bold text-text">{step.title}</h3>
                  <p className="relative mt-3 leading-relaxed text-text-dim">{step.description}</p>
                </article>
                {index < STEPS.length - 1 && (
                  <span className="absolute -right-5 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-card text-sm text-brand-fill shadow-md md:flex" aria-hidden="true">
                    <ArrowRightOutlined />
                  </span>
                )}
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
