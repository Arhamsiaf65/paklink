"use client";

import type { ReactNode } from "react";
import { ArrowDownOutlined, ArrowRightOutlined, CarFilled, CaretRightFilled, SafetyCertificateFilled, ThunderboltFilled } from "@ant-design/icons";
import { APP_ACTIONS, MapArt, MapPin } from "@/components/marketing/app-preview";
import { LinkButton } from "@/components/ui/link-button";
import { useGetStartedHref } from "@/hooks/use-get-started-href";

const HERO_BACKGROUND_ALT = "A white sedan parked on a plaza in front of the Faisal Mosque in Islamabad";

interface TrustItem {
  icon: ReactNode;
  title: string;
  subtitle: string;
}

const TRUST_ITEMS: TrustItem[] = [
  { icon: <SafetyCertificateFilled />, title: "100% Private", subtitle: "& Secure" },
  { icon: <CarFilled />, title: "Smart Parking", subtitle: "Solutions" },
  { icon: <ThunderboltFilled />, title: "Instant & Reliable", subtitle: "Communication" },
];

/** White pill under the hero with the three promises, separated by hairlines. */
function TrustStrip() {
  return (
    <ul className="mx-auto grid  gap-4 rounded-[28px] border border-line bg-card px-6 py-5 shadow-md sm:grid-cols-3 sm:gap-0 sm:rounded-[24px] sm:p-10">
      {TRUST_ITEMS.map((item) => (
        <li key={item.title} className="flex items-center gap-3.5 sm:justify-center sm:border-l sm:border-line sm:px-6 sm:first:border-l-0">
          <span className="text-[32px] sm:text-[70px] leading-none text-brand-fill" aria-hidden="true">
            {item.icon}
          </span>
          <span className="text-[15px] leading-snug">
            <span className="block font-semibold text-[20px]">{item.title}</span>
            <span className="block text-text-dim">{item.subtitle}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Tilted frosted card floating beside the car: a map thumbnail with the car's pin and the app's three quick actions. */
function FeatureCard() {
  return (
    <div className="absolute right-[3%] top-[30%] z-10 hidden w-[150px] rotate-[4deg] lg:block xl:w-[170px]" role="img" aria-label="PakLink app preview: Find My Car, Anonymous Call and Nearby Parking">
      <span className="absolute -right-5 -top-6 block h-5 w-5 text-brand-fill" aria-hidden="true">
        <svg viewBox="0 0 20 20" className="h-full w-full" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M3 12 7 16M6 6l4 7M12 3l2 8" />
        </svg>
      </span>
      <div className="rounded-[22px] border border-line bg-card p-2.5 shadow-lg">
        <div className="relative h-[84px] overflow-hidden rounded-2xl border border-line xl:h-[96px]">
          <MapArt />
          <MapPin size={30} />
        </div>
        <ul className="mt-2.5 space-y-2 px-1 pb-1">
          {APP_ACTIONS.map((action) => (
            <li key={action.label} className="flex items-center gap-2.5 text-[12px] font-semibold text-text">
              <span className="flex w-[18px] shrink-0 justify-center text-[14px] text-brand-fill" aria-hidden="true">
                {action.icon}
              </span>
              {action.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Home page hero, after the brand mock-up: copy left, the car on the Faisal Mosque plaza right, a floating app card. */
export function HomeHero() {
  const getStartedHref = useGetStartedHref();

  return (
    <section className="relative overflow-hidden bg-paper">
      {/*
        The stage fills the window below the header (540-860px) and the copy scales with the window height, so on any
        screen, including zoomed-in browsers, the car and the buttons are in view and the trust strip sits just below.
      */}
      <div className="relative pt-[76px] md:flex md:h-[calc(100svh-72px)] md:max-h-[860px] md:min-h-[540px] md:items-center">
        <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 md:px-6">
          <div className="relative max-w-[620px] pt-6 md:pt-4">
            <p className="inline-flex items-center gap-2.5 rounded-full bg-paper-dim px-4 py-2 text-xs font-medium text-text">
              <span className="h-2.5 w-2.5 rounded-full bg-green" aria-hidden="true" />
              Pakistan&apos;s Smart Vehicle Network
            </p>
            <h1 className="mt-7 text-[48px] font-extrabold leading-[1.05] tracking-tight text-text sm:text-[60px] md:mt-[3vh] md:text-[clamp(38px,min(7.4vh,6vw),76px)]">
              Reach the driver.
              <span className="text-brand-accent block">
                Never see the
                <br />
                number.
              </span>
            </h1>
            <p className="mt-6 max-w-[460px] text-[18px] leading-relaxed text-text-dim md:mt-[2.4vh] md:max-w-[480px] md:text-[clamp(16px,2.5vh,20px)]">
              Find owners, share your location, and manage parking — all with <strong className="font-bold text-text">PakLink</strong>, the smart and anonymous vehicle communication platform.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-6 md:mt-[4vh]">
              <LinkButton href={getStartedHref} type="primary" size="large" icon={<ArrowRightOutlined />} iconPlacement="end" className="!h-14 !px-9 !text-base">
                Get Started
              </LinkButton>
              {/* Leads to the step-by-step walkthrough: no demo video exists yet. */}
              <LinkButton href="/how-it-works" type="text" size="large" className="!h-14 !gap-3 !px-1 !text-base !font-semibold hover:!bg-transparent">
                <span className="hero-glass flex h-11 w-11 items-center justify-center rounded-full border border-primary text-sm text-text" aria-hidden="true">
                  <CaretRightFilled />
                </span>
                Watch Demo
              </LinkButton>
            </div>
          </div>
        </div>

        <div className="relative mt-8 aspect-[4/3] w-full md:absolute md:inset-0 md:z-0 md:mt-0 md:aspect-auto">
          <img src="/hero-bg.jpg" alt={HERO_BACKGROUND_ALT} width={1672} height={941} fetchPriority="high" className="hero-bg hero-bg-photo h-full w-full object-cover" />
          <div className="hero-scrim pointer-events-none absolute inset-0" aria-hidden="true" />
        </div>

        <FeatureCard />
      </div>

      <div className="relative z-10 mx-auto mt-8 flex max-w-[1200px] flex-col items-center gap-5 px-4 pb-8 md:mt-12 md:px-6">
        <TrustStrip />
      </div>
    </section>
  );
}
