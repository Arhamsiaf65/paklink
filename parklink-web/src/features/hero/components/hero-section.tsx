"use client";

import dynamic from "next/dynamic";
import { Container } from "@/components/common/container";
import { Eyebrow } from "@/components/common/eyebrow";
import { buttonVariants } from "@/components/ui/button";
import { ScanHudCard } from "@/features/hero/components/scan-hud-card";

// The 3D canvas touches `window` via WebGL context creation, so it must
// never run during server rendering.
const HeroScene = dynamic(
  () => import("@/features/hero/components/hero-scene").then((m) => m.HeroScene),
  { ssr: false },
);

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <HeroScene />
      </div>

      <Container className="relative grid grid-cols-1 items-center gap-12 py-24 sm:py-28 md:grid-cols-[1.1fr_0.9fr] md:gap-16 lg:py-32">
        <div>
          <Eyebrow>Anonymous vehicle contact</Eyebrow>
          <h1 className="mb-6 font-display text-[clamp(38px,5vw,58px)] font-medium leading-[1.06] tracking-tight">
            Reach a driver <em className="font-medium not-italic text-gold-bright italic">without</em>
            <br />
            ever seeing their number.
          </h1>
          <p className="mb-8 max-w-[460px] text-[17px] text-ink-dim">
            PakLink connects security teams and event staff to vehicle owners in
            seconds — through a QR scan or a plate photo, no app install, no exposed
            phone numbers.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <a href="#cta" className={buttonVariants({ variant: "primary" })}>
              Request a demo
            </a>
            <a href="#how" className={buttonVariants({ variant: "ghost" })}>
              See how it works
            </a>
          </div>
        </div>

        <ScanHudCard />
      </Container>
    </section>
  );
}
