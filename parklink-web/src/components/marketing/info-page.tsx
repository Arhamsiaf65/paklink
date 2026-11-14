import type { ReactNode } from "react";
import { PublicLayout } from "@/components/layout/public-layout";
import { CtaBanner } from "@/components/marketing/cta-banner";

export interface InfoSection {
  heading: string;
  body: ReactNode;
}

interface InfoPageProps {
  eyebrow: string;
  title: string;
  intro: ReactNode;
  sections: InfoSection[];
  /** Show the closing "Get Started" band (marketing pages) or not (legal pages). */
  withCta?: boolean;
}

/** Shared frame of the About, Privacy, Terms and Contact pages: heading, intro and titled sections. */
export function InfoPage({ eyebrow, title, intro, sections, withCta = false }: InfoPageProps) {
  return (
    <PublicLayout>
      <section className="hero-backdrop">
        <div className="mx-auto max-w-3xl px-4 py-16 md:px-6 md:py-24">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-primary-text">{eyebrow}</p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-text md:text-[52px]">{title}</h1>
          <div className="mt-5 text-lg leading-relaxed text-text-dim">{intro}</div>
        </div>
      </section>
      <div className="mx-auto max-w-3xl space-y-10 px-4 pb-16 pt-4 md:px-6 md:pb-24">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-2xl font-bold text-text">{section.heading}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-text-dim">{section.body}</div>
          </section>
        ))}
      </div>
      {withCta && <CtaBanner />}
    </PublicLayout>
  );
}
